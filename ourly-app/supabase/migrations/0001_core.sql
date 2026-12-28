-- Ourly 데이터 구조 1차: 계정, 커플 연결, 기념일, 장소, 공개 승인
-- 원칙: 둘만의 기록(couples, anniversaries, couple_places)과 공개 자료(public_places)를 다른 표에 둔다.
-- 상태를 바꾸는 중요한 일은 아래 함수로만 할 수 있다. 화면 코드가 표를 직접 고쳐 규칙을 건너뛸 수 없다.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text not null check (char_length(btrim(nickname)) between 1 and 10),
  birthday date check (birthday between '1900-01-01' and current_date),
  character_key text not null default 'peach' check (character_key ~ '^(peach|butter|animal:([0-9]|1[01]):[0-4])$'),
  created_at timestamptz not null default now()
);

create table public.couples (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'waiting' check (status in ('waiting', 'active', 'ended')),
  rep_id uuid references public.profiles (id) on delete set null,
  since date check (since <= current_date + 1),
  created_at timestamptz not null default now(),
  ended_at timestamptz,
  purge_at timestamptz
);

create table public.couple_members (
  couple_id uuid not null references public.couples (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  left_at timestamptz,
  primary key (couple_id, user_id)
);
-- 한 사람은 동시에 한 커플에만 속한다.
create unique index one_open_couple_per_user on public.couple_members (user_id) where left_at is null;

create table public.couple_invites (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid not null references public.profiles (id) on delete cascade,
  token_hash text not null unique, -- 초대 링크 원문은 저장하지 않는다.
  expires_at timestamptz not null,
  used_at timestamptz
);
create index on public.couple_invites (couple_id);

create table public.rep_requests (
  couple_id uuid primary key references public.couples (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.anniversaries (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 30),
  on_date date not null,
  yearly boolean not null default true,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.anniversaries (couple_id, on_date);

-- 모두에게 보이는 장소. 같은 장소는 한 번만 등록된다.
create table public.public_places (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  name text not null,
  category text not null,
  lat double precision not null,
  lng double precision not null,
  starts_on date,
  ends_on date,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.couple_places (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  category text not null check (category in ('카페', '맛집', '전시', '산책', '팝업')),
  lat double precision not null check (lat between 32 and 39.5),
  lng double precision not null check (lng between 124 and 132.5),
  starts_on date,
  ends_on date,
  visited_on date check (visited_on <= current_date + 1),
  memo text not null default '' check (char_length(memo) <= 120),
  public_place_id uuid references public.public_places (id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
create index on public.couple_places (couple_id);
create index on public.couple_places (public_place_id);

create table public.publish_requests (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples (id) on delete cascade,
  place_id uuid not null unique references public.couple_places (id) on delete cascade,
  requested_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- 권한 확인 함수 ------------------------------------------------------------
create schema if not exists private;
grant usage on schema private to authenticated;

-- 읽기: 연결을 끊은 뒤에도 보관 기간에는 볼 수 있다.
create function private.can_read(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.couple_members m join public.couples c on c.id = m.couple_id
    where m.couple_id = cid and m.user_id = auth.uid() and (c.purge_at is null or c.purge_at > now()));
$$;

-- 쓰기: 지금 속해 있는 커플만.
create function private.can_write(cid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.couple_members m join public.couples c on c.id = m.couple_id
    where m.couple_id = cid and m.user_id = auth.uid() and m.left_at is null and c.status <> 'ended');
$$;

create function private.is_partner(uid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.couple_members a join public.couple_members b on b.couple_id = a.couple_id
    where a.user_id = auth.uid() and b.user_id = uid and a.left_at is null and b.left_at is null);
$$;

create function private.my_couple() returns public.couples
language plpgsql stable security definer set search_path = '' as $$
declare c public.couples;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select x.* into c from public.couples x join public.couple_members m on m.couple_id = x.id
  where m.user_id = auth.uid() and m.left_at is null;
  if c.id is null then raise exception 'no_couple'; end if;
  return c;
end $$;

-- 행 단위 보안 --------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.couple_invites enable row level security;
alter table public.rep_requests enable row level security;
alter table public.anniversaries enable row level security;
alter table public.public_places enable row level security;
alter table public.couple_places enable row level security;
alter table public.publish_requests enable row level security;

revoke all on all tables in schema public from anon, authenticated;

grant select, insert on public.profiles to authenticated;
grant update (nickname, birthday, character_key) on public.profiles to authenticated;
create policy "내 정보와 상대방 정보 보기" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or private.is_partner(id));
create policy "내 정보 만들기" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "내 정보 고치기" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- 상태와 대표자는 함수로만 바꾼다. 직접 고칠 수 있는 칸은 만난 날뿐이다.
grant select on public.couples to authenticated;
grant update (since) on public.couples to authenticated;
create policy "우리 커플 보기" on public.couples for select to authenticated using (private.can_read(id));
create policy "만난 날 고치기" on public.couples for update to authenticated
  using (private.can_write(id)) with check (private.can_write(id));

grant select on public.couple_members to authenticated;
create policy "우리 커플 구성원 보기" on public.couple_members for select to authenticated using (private.can_read(couple_id));

grant select on public.rep_requests to authenticated;
create policy "대표자 변경 요청 보기" on public.rep_requests for select to authenticated using (private.can_read(couple_id));

grant select, delete on public.anniversaries to authenticated;
grant insert (couple_id, title, on_date, yearly), update (title, on_date, yearly) on public.anniversaries to authenticated;
create policy "기념일 보기" on public.anniversaries for select to authenticated using (private.can_read(couple_id));
create policy "기념일 추가" on public.anniversaries for insert to authenticated with check (private.can_write(couple_id));
create policy "기념일 수정" on public.anniversaries for update to authenticated
  using (private.can_write(couple_id)) with check (private.can_write(couple_id));
create policy "기념일 삭제" on public.anniversaries for delete to authenticated using (private.can_write(couple_id));

-- public_place_id는 직접 바꿀 수 없다. 공개는 publish_place 함수만 한다.
grant select, delete on public.couple_places to authenticated;
grant insert (couple_id, name, category, lat, lng, starts_on, ends_on, visited_on, memo) on public.couple_places to authenticated;
grant update (name, category, lat, lng, starts_on, ends_on, visited_on, memo) on public.couple_places to authenticated;
create policy "우리 장소 보기" on public.couple_places for select to authenticated using (private.can_read(couple_id));
create policy "우리 장소 추가" on public.couple_places for insert to authenticated with check (private.can_write(couple_id));
create policy "우리 장소 수정" on public.couple_places for update to authenticated
  using (private.can_write(couple_id)) with check (private.can_write(couple_id));
create policy "우리 장소 삭제" on public.couple_places for delete to authenticated using (private.can_write(couple_id));

grant select on public.publish_requests to authenticated;
create policy "공개 요청 보기" on public.publish_requests for select to authenticated using (private.can_read(couple_id));

-- 기간이 끝난 팝업은 조회에서 자동으로 빠진다. 날짜는 한국 시간 기준이다.
grant select on public.public_places to authenticated;
create policy "공개 장소 보기" on public.public_places for select to authenticated
  using (not hidden and (ends_on is null or ends_on >= (now() at time zone 'Asia/Seoul')::date));

-- 커플 만들기와 초대 ----------------------------------------------------------
create function public.create_couple() returns uuid
language plpgsql security definer set search_path = '' as $$
declare cid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'no_profile'; end if;
  select couple_id into cid from public.couple_members where user_id = auth.uid() and left_at is null;
  if cid is not null then return cid; end if;
  insert into public.couples (rep_id) values (auth.uid()) returning id into cid;
  insert into public.couple_members (couple_id, user_id) values (cid, auth.uid());
  return cid;
end $$;

-- 링크에 넣을 토큰을 돌려준다. 새로 만들면 이전 링크는 쓸 수 없다.
create function public.create_invite() returns text
language plpgsql security definer set search_path = '' as $$
declare c public.couples; t text;
begin
  c := private.my_couple();
  perform 1 from public.couples where id = c.id for update;
  if (select status from public.couples where id = c.id) <> 'waiting' then raise exception 'already_connected'; end if;
  t := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  delete from public.couple_invites where couple_id = c.id;
  insert into public.couple_invites (couple_id, created_by, token_hash, expires_at)
  values (c.id, auth.uid(), encode(sha256(convert_to(t, 'UTF8')), 'hex'), now() + interval '7 days');
  return t;
end $$;

create function public.preview_invite(token text) returns table (nickname text, character_key text, is_mine boolean)
language sql stable security definer set search_path = '' as $$
  select p.nickname, p.character_key, i.created_by = auth.uid()
  from public.couple_invites i join public.couples c on c.id = i.couple_id join public.profiles p on p.id = i.created_by
  where auth.uid() is not null and i.token_hash = encode(sha256(convert_to(token, 'UTF8')), 'hex')
    and i.used_at is null and i.expires_at > now() and c.status = 'waiting';
$$;

create function public.accept_invite(token text) returns uuid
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
    -- 먼저 혼자 담아둔 기록은 새 커플로 옮긴다.
    update public.couple_places set couple_id = i.couple_id where couple_id = mine;
    update public.anniversaries set couple_id = i.couple_id where couple_id = mine;
    update public.publish_requests set couple_id = i.couple_id where couple_id = mine;
    update public.couples t set since = coalesce(t.since, (select s.since from public.couples s where s.id = mine)) where t.id = i.couple_id;
    delete from public.couples where id = mine;
  end if;
  insert into public.couple_members (couple_id, user_id) values (i.couple_id, auth.uid());
  update public.couples set status = 'active' where id = i.couple_id;
  update public.couple_invites set used_at = now() where id = i.id;
  return i.couple_id;
end $$;

-- 대표자 바꾸기: 한 사람이 요청하고 다른 사람이 동의해야 한다. --------------------
create function public.request_rep_change() returns void
language plpgsql security definer set search_path = '' as $$
declare c public.couples;
begin
  c := private.my_couple();
  if c.status <> 'active' then raise exception 'not_connected'; end if;
  insert into public.rep_requests (couple_id, requested_by) values (c.id, auth.uid()) on conflict (couple_id) do nothing;
end $$;

create function public.answer_rep_change(agree boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.couples; r public.rep_requests;
begin
  c := private.my_couple();
  select * into r from public.rep_requests where couple_id = c.id for update;
  if r.couple_id is null then raise exception 'no_request'; end if;
  if agree and r.requested_by = auth.uid() then raise exception 'need_partner'; end if;
  if agree then
    update public.couples set rep_id = (
      select m.user_id from public.couple_members m
      where m.couple_id = c.id and m.left_at is null and m.user_id is distinct from c.rep_id limit 1)
    where id = c.id;
  end if;
  delete from public.rep_requests where couple_id = c.id;
end $$;

-- 장소 공개 -----------------------------------------------------------------
create function private.do_publish(p public.couple_places) returns void
language plpgsql security definer set search_path = '' as $$
declare k text; pid uuid;
begin
  -- 이름이 같고 약 100m 안에 있으면 같은 장소로 본다. 지도 연동 뒤에는 상호와 주소로 바꾼다.
  k := lower(regexp_replace(p.name, '[[:space:][:punct:]]', '', 'g')) || '|' || round(p.lat::numeric, 3) || '|' || round(p.lng::numeric, 3);
  insert into public.public_places as pp (dedupe_key, name, category, lat, lng, starts_on, ends_on)
  values (k, p.name, p.category, p.lat, p.lng, p.starts_on, p.ends_on)
  on conflict (dedupe_key) do update set name = pp.name
  returning id into pid;
  update public.couple_places set public_place_id = pid where id = p.id;
  delete from public.publish_requests where place_id = p.id;
end $$;

-- 돌려주는 값: 'published' 또는 'waiting'
create function public.publish_place(place uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.couples; p public.couple_places;
begin
  c := private.my_couple();
  if c.status <> 'active' then raise exception 'not_connected'; end if;
  select * into p from public.couple_places where id = place and couple_id = c.id for update;
  if p.id is null then raise exception 'not_found'; end if;
  if p.public_place_id is not null then return 'published'; end if;
  if p.visited_on is null then raise exception 'visit_first'; end if;
  if c.rep_id = auth.uid() then
    perform private.do_publish(p);
    return 'published';
  end if;
  insert into public.publish_requests (couple_id, place_id, requested_by) values (c.id, p.id, auth.uid())
  on conflict (place_id) do nothing;
  return 'waiting';
end $$;

create function public.answer_publish(request uuid, agree boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.couples; r public.publish_requests; p public.couple_places;
begin
  c := private.my_couple();
  select * into r from public.publish_requests where id = request and couple_id = c.id for update;
  if r.id is null then raise exception 'not_found'; end if;
  -- 서브는 자기 요청을 거둘 수만 있다.
  if c.rep_id is distinct from auth.uid() and (agree or r.requested_by <> auth.uid()) then raise exception 'rep_only'; end if;
  if agree then
    select * into p from public.couple_places where id = r.place_id for update;
    perform private.do_publish(p);
  else
    delete from public.publish_requests where id = r.id;
  end if;
end $$;

-- 공개를 내리는 일은 대표자가 아니어도 할 수 있다.
create function public.unpublish_place(place uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.couples; pid uuid;
begin
  c := private.my_couple();
  select public_place_id into pid from public.couple_places where id = place and couple_id = c.id for update;
  if pid is null then return; end if;
  update public.couple_places set public_place_id = null where id = place;
  delete from public.public_places pp where pp.id = pid
    and not exists (select 1 from public.couple_places x where x.public_place_id = pid);
end $$;

-- 우리 장소를 지우면, 다른 커플이 쓰지 않는 공개 장소도 함께 내린다.
create function private.drop_orphan_public() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.public_place_id is not null then
    delete from public.public_places pp where pp.id = old.public_place_id
      and not exists (select 1 from public.couple_places x where x.public_place_id = pp.id);
  end if;
  return old;
end $$;
create trigger couple_places_orphan after delete on public.couple_places
  for each row execute function private.drop_orphan_public();

-- 연결 끊기 -----------------------------------------------------------------
create function private.end_couple(cid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare pids uuid[];
begin
  select array_agg(public_place_id) into pids from public.couple_places where couple_id = cid and public_place_id is not null;
  update public.couple_places set public_place_id = null where couple_id = cid;
  delete from public.public_places pp where pp.id = any (pids)
    and not exists (select 1 from public.couple_places x where x.public_place_id = pp.id);
  delete from public.publish_requests where couple_id = cid;
  delete from public.rep_requests where couple_id = cid;
  delete from public.couple_invites where couple_id = cid;
  update public.couple_members set left_at = now() where couple_id = cid and left_at is null;
  update public.couples set status = 'ended', ended_at = now(), purge_at = now() + interval '30 days' where id = cid;
end $$;

-- 상대방 동의 없이 언제든 끊을 수 있다.
create function public.disconnect_couple() returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare c public.couples;
begin
  c := private.my_couple();
  if c.status <> 'active' then raise exception 'not_connected'; end if;
  perform 1 from public.couples where id = c.id for update;
  perform private.end_couple(c.id);
  return (select purge_at from public.couples where id = c.id);
end $$;

-- 회원 탈퇴: 연결을 끊고 계정을 지운다. 상대방 기록은 30일 동안 남는다.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare cid uuid; st text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  select c.id, c.status into cid, st from public.couples c join public.couple_members m on m.couple_id = c.id
  where m.user_id = auth.uid() and m.left_at is null for update of c;
  if st = 'active' then perform private.end_couple(cid);
  elsif st = 'waiting' then delete from public.couples where id = cid; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- 보관 기간이 지난 기록 지우기. 하루 한 번 예약 실행한다(README 참고).
create function private.purge_ended_couples() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.couples where purge_at <= now();
  get diagnostics n = row_count;
  return n;
end $$;

-- 함수 실행 권한: 로그인한 사람만, 필요한 것만.
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon, authenticated;
grant execute on function private.can_read(uuid), private.can_write(uuid), private.is_partner(uuid) to authenticated;
grant execute on function public.create_couple(), public.create_invite(), public.preview_invite(text), public.accept_invite(text),
  public.request_rep_change(), public.answer_rep_change(boolean), public.publish_place(uuid), public.answer_publish(uuid, boolean),
  public.unpublish_place(uuid), public.disconnect_couple(), public.delete_my_account() to authenticated;
