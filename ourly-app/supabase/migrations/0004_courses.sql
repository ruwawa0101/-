-- 코스와 현장 방문 인증. 0003을 실행한 뒤 한 번 실행한다.
--   courses, course_stops: 만든 사람 것. 연결한 동안에는 둘 다 보고 고치고, 해제하면 만든 사람에게 남는다.
--   checkins: 현장에서 확인한 방문. 직접 적는 방문일(visits)과 따로 둔다. 점령 점수는 이 표로만 계산한다.
--     점수를 만들 때 정할 것: 공개 장소만 세고, 연결한 두 사람이 같은 곳을 인증하면 한 번만 센다.

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 40),
  on_date date check (on_date between '2000-01-01' and '2100-01-01'),
  done_on date,
  version int not null default 1, -- 둘이 동시에 고쳤을 때 나중 사람이 덮어쓰지 않게 한다.
  created_at timestamptz not null default now()
);
create index on public.courses (owner_id);

create table public.course_stops (
  course_id uuid not null references public.courses (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  position int not null check (position between 1 and 10),
  primary key (course_id, place_id)
);
create index on public.course_stops (place_id);

-- 위치 좌표는 저장하지 않는다.
create table public.checkins (
  user_id uuid not null references public.profiles (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  day date not null default (now() at time zone 'Asia/Seoul')::date,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);
create index on public.checkins (user_id, day);
create index on public.checkins (place_id);

-- 권한 ----------------------------------------------------------------------
create function private.our_course(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.courses c where c.id = cid and (c.owner_id = auth.uid() or private.is_partner(c.owner_id)));
$$;

-- 우리 코스에 담긴 장소도 볼 수 있다. 코스에는 볼 수 있는 장소만 담을 수 있다.
create or replace function private.can_see(pid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_use(pid) or exists (select 1 from public.saves s where s.place_id = pid and s.user_id = auth.uid())
    or exists (select 1 from public.visits v where v.place_id = pid and v.user_id = auth.uid())
    or exists (select 1 from public.course_stops s where s.place_id = pid and private.our_course(s.course_id));
$$;

alter table public.courses enable row level security;
alter table public.course_stops enable row level security;
alter table public.checkins enable row level security;
revoke all on public.courses, public.course_stops, public.checkins from anon, authenticated;

-- 만들기와 고치기는 아래 함수로만 한다. 지우기는 만든 사람만 한다.
grant select, delete on public.courses to authenticated;
create policy "우리 코스 보기" on public.courses for select to authenticated using (owner_id = (select auth.uid()) or private.is_partner(owner_id));
create policy "내 코스 지우기" on public.courses for delete to authenticated using (owner_id = (select auth.uid()));
grant select on public.course_stops to authenticated;
create policy "우리 코스 장소 보기" on public.course_stops for select to authenticated using (private.our_course(course_id));
-- 인증은 check_in 함수로만 남길 수 있고, 지우거나 고칠 수 없다.
grant select on public.checkins to authenticated;
create policy "우리 인증 보기" on public.checkins for select to authenticated using (user_id = (select auth.uid()) or private.is_partner(user_id));

-- 장소 정보에 내가 현장에서 인증했는지를 더한다 ----------------------------------------
alter type public.place_row add attribute checked boolean;
create or replace function private.rows_for(ids uuid[]) returns setof public.place_row
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.category, p.address, p.lat, p.lng, p.link, p.starts_on, p.ends_on, p.is_public,
    p.status = 'closed', p.source = 'member' and (p.created_by = auth.uid() or private.is_partner(p.created_by)) is true,
    exists (select 1 from public.saves s where s.place_id = p.id and (s.user_id = auth.uid() or private.is_partner(s.user_id))),
    (select min(v.visited_on) from public.visits v where v.place_id = p.id and (v.user_id = auth.uid() or private.is_partner(v.user_id))),
    exists (select 1 from public.checkins k where k.place_id = p.id and k.user_id = auth.uid())
  from public.places p join unnest(ids) with ordinality o (id, n) on o.id = p.id order by o.n;
$$;

-- 코스 ----------------------------------------------------------------------
create function public.our_courses() returns table (id uuid, title text, on_date date, done_on date, version int, mine boolean, stops jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return query select c.id, c.title, c.on_date, c.done_on, c.version, c.owner_id = auth.uid(),
    coalesce((select jsonb_agg(to_jsonb(r)) from private.rows_for((select array_agg(s.place_id order by s.position) from public.course_stops s
      join public.places p on p.id = s.place_id and p.status <> 'hidden' where s.course_id = c.id)) r), '[]')
  from public.courses c where c.owner_id = auth.uid() or private.is_partner(c.owner_id)
  order by c.done_on desc nulls first, c.on_date nulls last, c.created_at desc;
end $$;

-- 새로 만들거나(course가 비었을 때) 통째로 고친다. seen은 화면이 마지막으로 본 version.
create function public.save_course(title text, places uuid[], on_date date default null, course uuid default null, seen int default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare c public.courses; n int := coalesce(cardinality(places), 0);
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if n < 1 or n > 10 then raise exception 'bad_count'; end if;
  if (select count(distinct x) from unnest(places) x) <> n then raise exception 'same_place'; end if;
  if course is null then
    perform 1 from public.profiles where id = auth.uid() for update;
    if not found then raise exception 'no_profile'; end if;
    if (select count(*) from public.courses x where x.owner_id = auth.uid()) >= 200 then raise exception 'too_many_courses'; end if;
  else
    select * into c from public.courses x where x.id = course for update;
    if c.id is null or not private.our_course(c.id) then raise exception 'not_found'; end if;
    if c.version is distinct from seen then raise exception 'changed'; end if;
  end if;
  if exists (select 1 from unnest(places) x where not private.can_see(x)) then raise exception 'not_found'; end if;
  if c.id is null then
    insert into public.courses (owner_id, title, on_date) values (auth.uid(), btrim(save_course.title), save_course.on_date) returning * into c;
  else
    update public.courses x set title = btrim(save_course.title), on_date = save_course.on_date, version = x.version + 1 where x.id = c.id;
    delete from public.course_stops where course_id = c.id;
  end if;
  insert into public.course_stops (course_id, place_id, position) select c.id, x, i from unnest(places) with ordinality o (x, i);
  return c.id;
end $$;

-- 다녀온 날을 적으면 담긴 장소에 내 방문일도 채운다. 이미 적은 방문일은 그대로 둔다. day가 비면 다녀오기 전으로 되돌린다.
create function public.finish_course(course uuid, day date default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.courses x where x.id = course for update;
  if not found or not private.our_course(course) then raise exception 'not_found'; end if;
  if day > (now() at time zone 'Asia/Seoul')::date or day < '2000-01-01' then raise exception 'bad_day'; end if;
  update public.courses x set done_on = day, version = x.version + 1 where x.id = course;
  if day is not null then
    insert into public.visits (user_id, place_id, visited_on) select auth.uid(), s.place_id, day from public.course_stops s where s.course_id = course on conflict do nothing;
  end if;
end $$;

-- 현장 방문 인증 ---------------------------------------------------------------
-- 200m 안, 장소마다 한 번, 하루 5곳. 거리는 여기서 계산하고 받은 위치는 남기지 않는다.
-- 휴대폰이 보낸 위치는 꾸며낼 수 있으므로, 점수를 줄 때는 이상한 활동을 따로 살펴야 한다.
create function public.check_in(place uuid, lat double precision, lng double precision, accuracy double precision) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare p public.places; m int; today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'no_profile'; end if;
  select * into p from public.places x where x.id = place and private.can_use(x.id);
  if p.id is null then raise exception 'not_found'; end if;
  if p.status <> 'open' or p.starts_on > today or p.ends_on < today then raise exception 'not_open'; end if;
  if exists (select 1 from public.checkins k where k.user_id = auth.uid() and k.place_id = place) then raise exception 'already_checked'; end if;
  if (lat between -90 and 90 and lng between -180 and 180 and accuracy >= 0 and accuracy <= 200) is not true then raise exception 'weak_gps'; end if;
  m := round(private.meters(p.lat, p.lng, check_in.lat, check_in.lng));
  if m > 200 then return jsonb_build_object('ok', false, 'meters', m); end if;
  if (select count(*) from public.checkins k where k.user_id = auth.uid() and k.day = today) >= 5 then raise exception 'day_limit'; end if;
  insert into public.checkins (user_id, place_id, day) values (auth.uid(), place, today);
  insert into public.visits (user_id, place_id, visited_on) values (auth.uid(), place, today) on conflict do nothing;
  return jsonb_build_object('ok', true, 'meters', m);
end $$;

-- 장소를 합치거나 정리할 때 코스와 인증도 함께 챙긴다 ------------------------------------
create or replace function private.merge_places(from_id uuid, into_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if from_id = into_id or not exists (select 1 from public.places where id = into_id and merged_into is null) then raise exception 'bad_target'; end if;
  insert into public.saves (user_id, place_id, created_at) select user_id, into_id, created_at from public.saves where place_id = from_id on conflict do nothing;
  insert into public.visits (user_id, place_id, visited_on, created_at) select user_id, into_id, visited_on, created_at from public.visits where place_id = from_id
    on conflict (user_id, place_id) do update set visited_on = least(public.visits.visited_on, excluded.visited_on);
  insert into public.place_notes (couple_id, place_id, memo) select couple_id, into_id, memo from public.place_notes where place_id = from_id on conflict do nothing;
  insert into public.checkins (user_id, place_id, day, created_at) select user_id, into_id, day, created_at from public.checkins where place_id = from_id on conflict do nothing;
  insert into public.course_stops (course_id, place_id, position) select course_id, into_id, position from public.course_stops where place_id = from_id on conflict do nothing;
  update public.courses set version = version + 1 where id in (select course_id from public.course_stops where place_id = from_id);
  delete from public.saves where place_id = from_id;
  delete from public.visits where place_id = from_id;
  delete from public.place_notes where place_id = from_id;
  delete from public.checkins where place_id = from_id;
  delete from public.course_stops where place_id = from_id;
  delete from public.publish_requests where place_id = from_id;
  update public.places set merged_into = into_id where merged_into = from_id;
  update public.places set status = 'hidden', merged_into = into_id where id = from_id;
  update public.place_reports set done_at = now() where done_at is null and place_id = from_id and kind = 'duplicate';
end $$;

create or replace function private.purge_ended_couples() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.couples where purge_at <= now();
  get diagnostics n = row_count;
  delete from public.places p where p.source = 'member' and not p.is_public and p.created_by is null
    and not exists (select 1 from public.saves s where s.place_id = p.id) and not exists (select 1 from public.visits v where v.place_id = p.id)
    and not exists (select 1 from public.course_stops s where s.place_id = p.id);
  return n;
end $$;

revoke execute on function private.our_course(uuid) from public, anon, authenticated;
grant execute on function private.our_course(uuid) to authenticated;
revoke execute on function public.our_courses(), public.save_course(text, uuid[], date, uuid, int), public.finish_course(uuid, date),
  public.check_in(uuid, double precision, double precision, double precision) from public, anon, authenticated;
grant execute on function public.our_courses(), public.save_course(text, uuid[], date, uuid, int), public.finish_course(uuid, date),
  public.check_in(uuid, double precision, double precision, double precision) to authenticated;
