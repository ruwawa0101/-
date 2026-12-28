-- 우리 버킷리스트. 0004를 실행한 뒤 한 번 실행한다.
-- 저장한 장소에 다녀와서 둘 다 후기를 남기면 채워진다. 둘만 보는 글이라 공개 후기와 별점에는 쓰지 않는다.
--   한 사람이 한 장소에 하나씩. 재방문 기록은 나중에 만들 공개 후기에서 받는다.
--   연결 전에 쓴 글은 나만 보고(owner_id), 연결한 뒤에 쓴 글은 둘이 본다(couple_id).
--   연결을 해제하면 둘이 보던 글은 30일 뒤 커플 기록과 함께 지워지고, 나만 보던 글은 남는다.

-- 화면에서 한 번도 쓰지 않은 한 칸짜리 메모를 대신한다.
drop table public.place_notes;

create table public.bucket_notes (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null, -- 탈퇴해도 상대방은 남은 기간 동안 볼 수 있다.
  owner_id uuid references public.profiles (id) on delete cascade,
  couple_id uuid references public.couples (id) on delete cascade,
  visited_on date not null check (visited_on >= '2000-01-01'),
  body text not null check (char_length(btrim(body)) between 1 and 300),
  created_at timestamptz not null default now(),
  check ((owner_id is null) <> (couple_id is null)),
  unique (owner_id, place_id),
  unique (couple_id, author_id, place_id)
);
create index on public.bucket_notes (place_id);
create index on public.bucket_notes (author_id);

alter table public.bucket_notes enable row level security;
revoke all on public.bucket_notes from anon, authenticated;
-- 쓰기와 고치기는 아래 함수로만 한다. 지우기는 쓴 사람만 한다.
grant select, delete on public.bucket_notes to authenticated;
create policy "버킷 후기 보기" on public.bucket_notes for select to authenticated
  using (owner_id = (select auth.uid()) or private.can_read(couple_id));
create policy "내 버킷 후기 지우기" on public.bucket_notes for delete to authenticated
  using (author_id = (select auth.uid()) and (owner_id = (select auth.uid()) or private.can_write(couple_id)));

-- 지금 연결된 커플. 상대방을 기다리는 중이거나 혼자면 비어 있다.
create function private.active_couple() returns uuid
language sql stable security definer set search_path = '' as $$
  select c.id from public.couples c join public.couple_members m on m.couple_id = c.id
  where m.user_id = auth.uid() and m.left_at is null and c.status = 'active';
$$;

create function private.bucket_of(pid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'mine', n.author_id = auth.uid(), 'personal', n.owner_id is not null,
    'visited_on', n.visited_on, 'body', n.body) order by n.created_at), '[]')
  from public.bucket_notes n where n.place_id = pid and (n.owner_id = auth.uid() or n.couple_id = private.active_couple());
$$;

create function public.bucket_notes_of(place uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return private.bucket_of(place);
end $$;

-- 목록: 우리가 저장했거나 다녀온 곳, 그리고 후기를 남긴 곳.
create function public.our_bucket() returns table (place jsonb, notes jsonb)
language plpgsql stable security definer set search_path = '' as $$
declare ids uuid[];
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select array_agg(distinct x.id) into ids from (
    select p.id from public.our_places() p
    union select n.place_id from public.bucket_notes n where n.owner_id = auth.uid() or n.couple_id = private.active_couple()) x
  join public.places q on q.id = x.id and q.status <> 'hidden';
  return query select to_jsonb(r), private.bucket_of(r.id) from private.rows_for(ids) r;
end $$;

create function public.save_bucket_note(place uuid, day date, body text, note uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare n public.bucket_notes; cid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  -- 같은 사람이 동시에 두 번 눌러도 하나만 남게 한다.
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'no_profile'; end if;
  cid := private.active_couple();
  if day is null or day > (now() at time zone 'Asia/Seoul')::date or day < '2000-01-01' then raise exception 'bad_day'; end if;
  if note is not null then
    select * into n from public.bucket_notes x where x.id = note and x.author_id = auth.uid() and x.place_id = place
      and (x.owner_id = auth.uid() or x.couple_id = cid) for update;
    if n.id is null then raise exception 'not_found'; end if;
  elsif not private.can_see(place) then raise exception 'not_found'; end if;
  if note is not null then
    update public.bucket_notes x set visited_on = day, body = btrim(save_bucket_note.body) where x.id = note;
    return note;
  end if;
  if exists (select 1 from public.bucket_notes x where x.place_id = place and x.author_id = auth.uid() and (x.owner_id = auth.uid() or x.couple_id = cid)) then
    raise exception 'already_noted'; end if;
  insert into public.bucket_notes (place_id, author_id, owner_id, couple_id, visited_on, body)
    values (place, auth.uid(), case when cid is null then auth.uid() end, cid, day, btrim(save_bucket_note.body)) returning * into n;
  insert into public.saves (user_id, place_id) values (auth.uid(), place) on conflict do nothing;
  insert into public.visits (user_id, place_id, visited_on) values (auth.uid(), place, day) on conflict do nothing;
  return n.id;
end $$;

-- 혼자 쓴 후기를 둘이 보는 후기로 바꾼다. 저절로 바뀌는 일은 없다.
create function public.share_bucket_note(note uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare cid uuid := private.active_couple();
begin
  if cid is null then raise exception 'not_connected'; end if;
  update public.bucket_notes set owner_id = null, couple_id = cid where id = note and owner_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
end $$;

-- 장소를 합치거나 정리할 때 버킷 후기도 함께 챙긴다 --------------------------------------
create or replace function private.merge_places(from_id uuid, into_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if from_id = into_id or not exists (select 1 from public.places where id = into_id and merged_into is null) then raise exception 'bad_target'; end if;
  insert into public.saves (user_id, place_id, created_at) select user_id, into_id, created_at from public.saves where place_id = from_id on conflict do nothing;
  insert into public.visits (user_id, place_id, visited_on, created_at) select user_id, into_id, visited_on, created_at from public.visits where place_id = from_id
    on conflict (user_id, place_id) do update set visited_on = least(public.visits.visited_on, excluded.visited_on);
  insert into public.checkins (user_id, place_id, day, created_at) select user_id, into_id, day, created_at from public.checkins where place_id = from_id on conflict do nothing;
  insert into public.course_stops (course_id, place_id, position) select course_id, into_id, position from public.course_stops where place_id = from_id on conflict do nothing;
  update public.courses set version = version + 1 where id in (select course_id from public.course_stops where place_id = from_id);
  -- 글은 버리지 않는다. 같은 사람 글이 양쪽에 있으면 한 글로 이어 붙인다.
  update public.bucket_notes b set body = left(b.body || E'\n' || a.body, 300), visited_on = least(a.visited_on, b.visited_on) from public.bucket_notes a
    where a.place_id = from_id and b.place_id = into_id and b.author_id is not distinct from a.author_id
      and b.owner_id is not distinct from a.owner_id and b.couple_id is not distinct from a.couple_id;
  update public.bucket_notes a set place_id = into_id where a.place_id = from_id and not exists (select 1 from public.bucket_notes b
    where b.place_id = into_id and b.author_id is not distinct from a.author_id
      and b.owner_id is not distinct from a.owner_id and b.couple_id is not distinct from a.couple_id);
  delete from public.bucket_notes where place_id = from_id;
  delete from public.saves where place_id = from_id;
  delete from public.visits where place_id = from_id;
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
    and not exists (select 1 from public.course_stops s where s.place_id = p.id) and not exists (select 1 from public.bucket_notes b where b.place_id = p.id);
  return n;
end $$;

revoke execute on function private.active_couple(), private.bucket_of(uuid) from public, anon, authenticated;
revoke execute on function public.bucket_notes_of(uuid), public.our_bucket(), public.save_bucket_note(uuid, date, text, uuid), public.share_bucket_note(uuid) from public, anon, authenticated;
grant execute on function public.bucket_notes_of(uuid), public.our_bucket(), public.save_bucket_note(uuid, date, text, uuid), public.share_bucket_note(uuid) to authenticated;
