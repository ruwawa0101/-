-- 장소 2차: 개인 공간과 공동 공간을 나누고, 공공데이터로 만든 장소 목록을 쓴다. 0001, 0002를 실행한 뒤 한 번 실행한다.
-- 바뀌는 점
--   places: 장소 하나에 한 줄. 공공데이터(open) 또는 회원 등록(member).
--   saves, visits: 저장과 방문일은 각자 것. 연결하면 서로 보이고, 해제해도 내 것은 남는다.
--   place_notes: 둘이 함께 쓰는 메모. 커플에 속해서 해제하면 30일 뒤에 지워진다.
-- 네이버·카카오 검색 결과는 이 표에 넣지 않는다. 두 곳 모두 저장을 금지한다.

create extension if not exists pg_trgm;

drop function public.publish_place(uuid);
drop function public.answer_publish(uuid, boolean);
drop function public.unpublish_place(uuid);
drop function private.do_publish(public.couple_places);
drop table public.publish_requests;
drop table public.couple_places cascade;
drop table public.public_places cascade;
drop function private.drop_orphan_public();

create table public.places (
  id uuid primary key default gen_random_uuid(),
  source text not null default 'member' check (source in ('open', 'member')),
  source_id text unique, -- 공공데이터의 상가업소번호
  name text not null check (char_length(btrim(name)) between 1 and 80),
  name_key text not null generated always as (lower(regexp_replace(name, '[[:space:][:punct:]]', '', 'g'))) stored,
  category text not null check (category in ('음식', '카페', '놀거리', '숙소', '전시', '산책', '팝업')),
  address text not null default '',
  sido text not null default '',
  sigungu text not null default '',
  lat double precision not null check (lat between 32 and 39.5),
  lng double precision not null check (lng between 124 and 132.5),
  link text not null default '' check (link = '' or (char_length(link) <= 400 and link ~
    '^https://(naver\.me|map\.naver\.com|m\.map\.naver\.com|place\.naver\.com|m\.place\.naver\.com|map\.kakao\.com|m\.map\.kakao\.com|place\.map\.kakao\.com|kko\.kakao\.com|kko\.to)/')),
  starts_on date,
  ends_on date,
  is_public boolean not null default false,
  status text not null default 'open' check (status in ('open', 'closed', 'hidden')),
  merged_into uuid references public.places (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  seen_on date, -- 공공데이터에서 마지막으로 확인한 날
  created_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index places_map on public.places (lat, lng) where is_public and status = 'open';
create index places_prefix on public.places (name_key text_pattern_ops) where is_public and status = 'open';
create index places_words on public.places using gin (name_key gin_trgm_ops) where is_public and status = 'open';
create index places_link on public.places (link) where link <> '';
create index places_owner on public.places (created_by);

create table public.saves (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);
create index on public.saves (place_id);

create table public.visits (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  visited_on date not null check (visited_on between '2000-01-01' and current_date + 1),
  created_at timestamptz not null default now(),
  primary key (user_id, place_id)
);
create index on public.visits (place_id);

create table public.place_notes (
  couple_id uuid not null references public.couples (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  memo text not null check (char_length(memo) between 1 and 120),
  primary key (couple_id, place_id)
);

create table public.publish_requests (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  place_id uuid not null unique references public.places (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on public.publish_requests (couple_id);

create table public.place_reports (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  kind text not null check (kind in ('duplicate', 'closed', 'wrong')),
  same_as uuid references public.places (id) on delete cascade,
  reported_by uuid default auth.uid() references public.profiles (id) on delete set null,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  check ((kind = 'duplicate') = (same_as is not null) and same_as is distinct from place_id),
  unique (place_id, kind, reported_by)
);

-- 이름과 거리 비교 ------------------------------------------------------------
create function private.name_key(s text) returns text language sql immutable set search_path = '' as
$$ select lower(regexp_replace(coalesce(s, ''), '[[:space:][:punct:]]', '', 'g')) $$;

create function private.meters(a_lat double precision, a_lng double precision, b_lat double precision, b_lng double precision)
returns double precision language sql immutable set search_path = '' as
$$ select 111320 * sqrt(power(a_lat - b_lat, 2) + power((a_lng - b_lng) * cos(radians((a_lat + b_lat) / 2)), 2)) $$;

-- 같거나, 한쪽이 다른 쪽을 품거나, 한 글자만 다르면 비슷한 이름으로 본다.
create function private.alike(a text, b text) returns boolean
language plpgsql immutable set search_path = '' as $$
declare i int := 1; j int := 1; d int := 0; la int := char_length(a); lb int := char_length(b);
begin
  if a = '' or b = '' then return false; end if;
  if a = b then return true; end if;
  if least(la, lb) >= 2 and (strpos(a, b) > 0 or strpos(b, a) > 0) then return true; end if;
  if least(la, lb) < 4 or abs(la - lb) > 1 then return false; end if;
  while i <= la and j <= lb loop
    if substr(a, i, 1) = substr(b, j, 1) then i := i + 1; j := j + 1; continue; end if;
    d := d + 1;
    if d > 1 then return false; end if;
    if la > lb then i := i + 1; elsif lb > la then j := j + 1; else i := i + 1; j := j + 1; end if;
  end loop;
  return d + (la - i + 1) + (lb - j + 1) <= 1;
end $$;

-- 권한 ----------------------------------------------------------------------
-- 공개 장소이거나, 나 또는 지금 연결된 상대방이 등록한 곳.
create function private.can_use(pid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.places p where p.id = pid and p.status <> 'hidden'
    and (p.is_public or p.created_by = auth.uid() or private.is_partner(p.created_by)));
$$;
-- 함께 쓰던 비공개 장소도 내가 저장했거나 다녀왔다면 해제한 뒤에 계속 볼 수 있다.
create function private.can_see(pid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can_use(pid) or exists (select 1 from public.saves s where s.place_id = pid and s.user_id = auth.uid())
    or exists (select 1 from public.visits v where v.place_id = pid and v.user_id = auth.uid());
$$;

alter table public.places enable row level security;
alter table public.saves enable row level security;
alter table public.visits enable row level security;
alter table public.place_notes enable row level security;
alter table public.publish_requests enable row level security;
alter table public.place_reports enable row level security;
revoke all on public.places, public.saves, public.visits, public.place_notes, public.publish_requests, public.place_reports from anon, authenticated;

-- 다른 회원이 등록했다는 사실(created_by)은 읽을 수 없게 칸을 나눠 허락한다.
grant select (id, source, name, category, address, sido, sigungu, lat, lng, link, starts_on, ends_on, is_public, status, merged_into) on public.places to authenticated;
create policy "장소 보기" on public.places for select to authenticated
  using ((is_public and status <> 'hidden') or private.can_see(id));

grant select, delete on public.saves to authenticated;
grant insert (place_id) on public.saves to authenticated;
create policy "저장 보기" on public.saves for select to authenticated using (user_id = (select auth.uid()) or private.is_partner(user_id));
create policy "저장하기" on public.saves for insert to authenticated with check (user_id = (select auth.uid()) and private.can_use(place_id));
create policy "저장 취소" on public.saves for delete to authenticated using (user_id = (select auth.uid()));

grant select, delete on public.visits to authenticated;
grant insert (place_id, visited_on), update (visited_on) on public.visits to authenticated;
create policy "방문 보기" on public.visits for select to authenticated using (user_id = (select auth.uid()) or private.is_partner(user_id));
create policy "방문 적기" on public.visits for insert to authenticated with check (user_id = (select auth.uid()) and private.can_use(place_id));
create policy "방문 고치기" on public.visits for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "방문 지우기" on public.visits for delete to authenticated using (user_id = (select auth.uid()));

grant select, delete on public.place_notes to authenticated;
grant insert (couple_id, place_id, memo), update (memo) on public.place_notes to authenticated;
create policy "메모 보기" on public.place_notes for select to authenticated using (private.can_read(couple_id));
create policy "메모 쓰기" on public.place_notes for insert to authenticated with check (private.can_write(couple_id) and private.can_see(place_id));
create policy "메모 고치기" on public.place_notes for update to authenticated using (private.can_write(couple_id)) with check (private.can_write(couple_id));
create policy "메모 지우기" on public.place_notes for delete to authenticated using (private.can_write(couple_id));

grant select on public.publish_requests to authenticated;
create policy "공개 요청 보기" on public.publish_requests for select to authenticated using (private.can_read(couple_id));

grant insert (place_id, kind, same_as) on public.place_reports to authenticated;
create policy "장소 제보" on public.place_reports for insert to authenticated
  with check (reported_by = (select auth.uid()) and private.can_use(place_id) and (same_as is null or private.can_use(same_as)));

-- 지도와 검색 ----------------------------------------------------------------
create type public.place_row as (id uuid, name text, category text, address text, lat double precision, lng double precision,
  link text, starts_on date, ends_on date, is_public boolean, closed boolean, ours boolean, saved boolean, visited_on date);

create function private.rows_for(ids uuid[]) returns setof public.place_row
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.category, p.address, p.lat, p.lng, p.link, p.starts_on, p.ends_on, p.is_public,
    p.status = 'closed', p.source = 'member' and (p.created_by = auth.uid() or private.is_partner(p.created_by)) is true,
    exists (select 1 from public.saves s where s.place_id = p.id and (s.user_id = auth.uid() or private.is_partner(s.user_id))),
    (select min(v.visited_on) from public.visits v where v.place_id = p.id and (v.user_id = auth.uid() or private.is_partner(v.user_id)))
  from public.places p join unnest(ids) with ordinality o (id, n) on o.id = p.id order by o.n;
$$;

-- 화면에 보이는 곳. 우리 장소는 모두, 나머지는 200곳까지 돌려준다.
create function public.places_in(south double precision, west double precision, north double precision, east double precision, kind text default '')
returns setof public.place_row
language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Seoul')::date; ids uuid[];
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select array_agg(q.id) into ids from (
    (select p.id from public.places p
      where p.status = 'open' and p.lat between south and north and p.lng between west and east
        and (kind = '' or p.category = kind) and (p.ends_on is null or p.ends_on >= today)
        and p.id in (select s.place_id from public.saves s where s.user_id = auth.uid() or private.is_partner(s.user_id)
          union select v.place_id from public.visits v where v.user_id = auth.uid() or private.is_partner(v.user_id))
      limit 500)
    union
    (select p.id from public.places p
      where p.is_public and p.status = 'open' and p.lat between south and north and p.lng between west and east
        and (kind = '' or p.category = kind) and (p.ends_on is null or p.ends_on >= today)
      limit 200)) q;
  return query select * from private.rows_for(coalesce(ids, '{}'));
end $$;

-- 두 글자까지는 앞부분이 같은 이름만, 세 글자부터는 이름 중간도 찾는다.
create function public.search_places(q text, near_lat double precision default 37.55, near_lng double precision default 127.0)
returns setof public.place_row
language plpgsql stable security definer set search_path = '' as $$
declare k text := left(private.name_key(q), 30); today date := (now() at time zone 'Asia/Seoul')::date; ids uuid[];
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if char_length(k) < 1 then return; end if;
  select array_agg(t.id order by t.mine desc, t.m) into ids from (
    select x.id, x.mine, private.meters(x.lat, x.lng, near_lat, near_lng) m from (
      select p.id, p.lat, p.lng, true mine from public.places p
        where p.created_by is not null and (p.created_by = auth.uid() or private.is_partner(p.created_by))
          and p.status = 'open' and strpos(p.name_key, k) > 0
      union
      (select p.id, p.lat, p.lng, false from public.places p
        where p.is_public and p.status = 'open' and (p.created_by is null or not (p.created_by = auth.uid() or private.is_partner(p.created_by)))
          and p.name_key like (case when char_length(k) >= 3 then '%' else '' end) || k || '%'
          and (p.ends_on is null or p.ends_on >= today)
        limit 2000)) x
    order by mine desc, m limit 30) t;
  return query select * from private.rows_for(coalesce(ids, '{}'));
end $$;

-- 내 장소와 상대방 장소
create function public.our_places() returns setof public.place_row
language plpgsql stable security definer set search_path = '' as $$
declare ids uuid[];
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select array_agg(t.place_id order by t.at desc) into ids from (
    select u.place_id, max(u.at) at from (
      select s.place_id, s.created_at at from public.saves s where s.user_id = auth.uid() or private.is_partner(s.user_id)
      union all select v.place_id, v.created_at from public.visits v where v.user_id = auth.uid() or private.is_partner(v.user_id)) u
    join public.places p on p.id = u.place_id and p.status <> 'hidden' group by u.place_id) t;
  return query select * from private.rows_for(coalesce(ids, '{}'));
end $$;

-- 등록과 중복 확인 --------------------------------------------------------------
create type public.similar_row as (id uuid, name text, category text, address text, meters int, same_link boolean);

-- 공개 장소와 우리 장소하고만 비교한다. 다른 회원의 비공개 장소와 겹쳐도 알리지 않는다.
create function public.similar_places(name text, lat double precision, lng double precision, link text default '')
returns setof public.similar_row
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, p.category, p.address, round(private.meters(p.lat, p.lng, similar_places.lat, similar_places.lng))::int,
    similar_places.link <> '' and p.link = similar_places.link
  from public.places p
  where auth.uid() is not null and p.status = 'open' and (p.is_public or p.created_by = auth.uid() or private.is_partner(p.created_by))
    and ((similar_places.link <> '' and p.link = similar_places.link)
      or (p.lat between similar_places.lat - 0.0015 and similar_places.lat + 0.0015
        and p.lng between similar_places.lng - 0.002 and similar_places.lng + 0.002
        and private.meters(p.lat, p.lng, similar_places.lat, similar_places.lng) <= 150
        and private.alike(p.name_key, private.name_key(similar_places.name))))
  order by 6 desc, 5 limit 3;
$$;

create function public.register_place(name text, category text, lat double precision, lng double precision, link text default '',
  starts_on date default null, ends_on date default null, different boolean default false) returns uuid
language plpgsql security definer set search_path = '' as $$
declare pid uuid; s public.similar_row;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'no_profile'; end if;
  if (select count(*) from public.places p where p.created_by = auth.uid() and p.created_at > now() - interval '1 day') >= 50 then raise exception 'too_many'; end if;
  select * into s from public.similar_places(register_place.name, register_place.lat, register_place.lng, coalesce(register_place.link, '')) limit 1;
  if s.same_link then raise exception 'same_link'; end if;
  if s.id is not null and not different then raise exception 'similar'; end if;
  insert into public.places (name, category, lat, lng, link, starts_on, ends_on, created_by)
  values (btrim(register_place.name), register_place.category, register_place.lat, register_place.lng, coalesce(register_place.link, ''),
    register_place.starts_on, register_place.ends_on, auth.uid()) returning id into pid;
  insert into public.saves (user_id, place_id) values (auth.uid(), pid);
  return pid;
end $$;

-- 공개 ----------------------------------------------------------------------
create function private.our_place(pid uuid, cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.places p join public.couple_members m on m.user_id = p.created_by
    where p.id = pid and m.couple_id = cid and m.left_at is null and p.source = 'member');
$$;

create function private.do_publish(pid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare p public.places;
begin
  select * into p from public.places where id = pid for update;
  if exists (select 1 from public.places x where x.id <> pid and x.is_public and x.status = 'open' and (
      (p.link <> '' and x.link = p.link)
      or (x.lat between p.lat - 0.0015 and p.lat + 0.0015 and x.lng between p.lng - 0.002 and p.lng + 0.002
        and x.name_key = p.name_key and private.meters(x.lat, x.lng, p.lat, p.lng) <= 150))) then
    raise exception 'already_public';
  end if;
  update public.places set is_public = true where id = pid;
  delete from public.publish_requests where place_id = pid;
end $$;

-- 돌려주는 값: 'published' 또는 'waiting'
create function public.publish_place(place uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.couples;
begin
  c := private.my_couple();
  if c.status <> 'active' then raise exception 'not_connected'; end if;
  if not private.our_place(place, c.id) then raise exception 'not_found'; end if;
  if (select is_public from public.places where id = place) then return 'published'; end if;
  if not exists (select 1 from public.visits v join public.couple_members m on m.user_id = v.user_id
    where v.place_id = place and m.couple_id = c.id and m.left_at is null) then raise exception 'visit_first'; end if;
  if c.rep_id = auth.uid() then perform private.do_publish(place); return 'published'; end if;
  insert into public.publish_requests (couple_id, place_id, requested_by) values (c.id, place, auth.uid()) on conflict (place_id) do nothing;
  return 'waiting';
end $$;

create function public.answer_publish(request uuid, agree boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.couples; r public.publish_requests;
begin
  c := private.my_couple();
  select * into r from public.publish_requests where id = request and couple_id = c.id for update;
  if r.id is null then raise exception 'not_found'; end if;
  -- 서브는 자기 요청을 거둘 수만 있다.
  if c.rep_id is distinct from auth.uid() and (agree or r.requested_by <> auth.uid()) then raise exception 'rep_only'; end if;
  if agree then perform private.do_publish(r.place_id); else delete from public.publish_requests where id = r.id; end if;
end $$;

-- 공개를 내리는 일은 대표자가 아니어도 할 수 있다. 이미 저장한 사람에게는 계속 보인다.
create function public.unpublish_place(place uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.couples;
begin
  c := private.my_couple();
  if not private.our_place(place, c.id) then raise exception 'not_found'; end if;
  update public.places set is_public = false where id = place;
end $$;

-- 연결 함수 고치기 --------------------------------------------------------------
create or replace function public.accept_invite(token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare i public.couple_invites; mine uuid; mine_status text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'no_profile'; end if;
  select * into i from public.couple_invites
  where token_hash = encode(sha256(convert_to(token, 'UTF8')), 'hex') for update;
  if i.id is null or i.used_at is not null or i.expires_at <= now() then raise exception 'invalid_invite'; end if;
  if i.created_by = auth.uid() then raise exception 'own_invite'; end if;
  select m.couple_id into mine from public.couple_members m where m.user_id = auth.uid() and m.left_at is null;
  -- 두 사람이 서로의 링크를 동시에 눌러도 멈추지 않도록 항상 같은 순서로 잠근다.
  perform 1 from public.couples where id in (i.couple_id, mine) order by id for update;
  if (select status from public.couples where id = i.couple_id) is distinct from 'waiting' then raise exception 'invalid_invite'; end if;
  if mine is not null then
    select status into mine_status from public.couples where id = mine;
    if mine_status <> 'waiting' then raise exception 'already_connected'; end if;
    -- 혼자 등록한 기념일은 새 커플로 옮긴다. 저장한 장소와 방문일은 각자 것이라 옮길 필요가 없다.
    update public.anniversaries set couple_id = i.couple_id where couple_id = mine;
    update public.couples t set since = coalesce(t.since, (select s.since from public.couples s where s.id = mine)) where t.id = i.couple_id;
    delete from public.couples where id = mine;
  end if;
  insert into public.couple_members (couple_id, user_id) values (i.couple_id, auth.uid());
  update public.couples set status = 'active' where id = i.couple_id;
  update public.couple_invites set used_at = now() where id = i.id;
  return i.couple_id;
end $$;

create or replace function private.end_couple(cid uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- 공개한 장소는 바로 내린다. 저장과 방문일은 각자에게 남는다.
  update public.places set is_public = false where source = 'member' and is_public
    and created_by in (select user_id from public.couple_members where couple_id = cid and left_at is null);
  delete from public.publish_requests where couple_id = cid;
  delete from public.rep_requests where couple_id = cid;
  delete from public.couple_invites where couple_id = cid;
  update public.couple_members set left_at = now() where couple_id = cid and left_at is null;
  update public.couples set status = 'ended', ended_at = now(), purge_at = now() + interval '30 days' where id = cid;
end $$;

-- 하루 한 번: 보관 기간이 지난 커플 기록과, 만든 사람도 저장한 사람도 없는 비공개 장소를 지운다.
create or replace function private.purge_ended_couples() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.couples where purge_at <= now();
  get diagnostics n = row_count;
  delete from public.places p where p.source = 'member' and not p.is_public and p.created_by is null
    and not exists (select 1 from public.saves s where s.place_id = p.id) and not exists (select 1 from public.visits v where v.place_id = p.id);
  return n;
end $$;

-- 관리자용: SQL Editor에서만 실행할 수 있다 -------------------------------------------
-- 중복 장소 합치기. 저장, 방문일, 메모를 남길 곳으로 옮긴다.
create function private.merge_places(from_id uuid, into_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if from_id = into_id or not exists (select 1 from public.places where id = into_id and merged_into is null) then raise exception 'bad_target'; end if;
  insert into public.saves (user_id, place_id, created_at) select user_id, into_id, created_at from public.saves where place_id = from_id on conflict do nothing;
  insert into public.visits (user_id, place_id, visited_on, created_at) select user_id, into_id, visited_on, created_at from public.visits where place_id = from_id
    on conflict (user_id, place_id) do update set visited_on = least(public.visits.visited_on, excluded.visited_on);
  insert into public.place_notes (couple_id, place_id, memo) select couple_id, into_id, memo from public.place_notes where place_id = from_id on conflict do nothing;
  delete from public.saves where place_id = from_id;
  delete from public.visits where place_id = from_id;
  delete from public.place_notes where place_id = from_id;
  delete from public.publish_requests where place_id = from_id;
  update public.places set merged_into = into_id where merged_into = from_id;
  update public.places set status = 'hidden', merged_into = into_id where id = from_id;
  update public.place_reports set done_at = now() where done_at is null and place_id = from_id and kind = 'duplicate';
end $$;

-- 합치거나 숨긴 장소는 다음에 공공데이터를 다시 불러와도 되살아나지 않는다.
create function private.keep_hidden() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.status = 'hidden' and new.seen_on is distinct from old.seen_on then new.status := 'hidden'; end if;
  return new;
end $$;
create trigger places_keep_hidden before update on public.places for each row execute function private.keep_hidden();

-- 이번 공공데이터에 없는 가게는 문을 닫은 것으로 바꾼다. 다시 나오면 불러오기가 되살린다.
create function public.close_missing(batch date, regions text[]) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.places set status = 'closed' where source = 'open' and status = 'open' and sido = any (regions) and seen_on < batch;
  get diagnostics n = row_count;
  return n;
end $$;

revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.can_read(uuid), private.can_write(uuid), private.is_partner(uuid), private.can_use(uuid), private.can_see(uuid) to authenticated;
revoke execute on function public.places_in(double precision, double precision, double precision, double precision, text), public.search_places(text, double precision, double precision),
  public.our_places(), public.similar_places(text, double precision, double precision, text),
  public.register_place(text, text, double precision, double precision, text, date, date, boolean),
  public.publish_place(uuid), public.answer_publish(uuid, boolean), public.unpublish_place(uuid), public.close_missing(date, text[]) from public, anon, authenticated;
grant execute on function public.places_in(double precision, double precision, double precision, double precision, text), public.search_places(text, double precision, double precision),
  public.our_places(), public.similar_places(text, double precision, double precision, text),
  public.register_place(text, text, double precision, double precision, text, date, date, boolean),
  public.publish_place(uuid), public.answer_publish(uuid, boolean), public.unpublish_place(uuid) to authenticated;
-- 불러오기는 서버 키를 쓰는 컴퓨터에서만 한다.
grant select, insert, update on public.places to service_role;
grant execute on function public.close_missing(date, text[]) to service_role;
