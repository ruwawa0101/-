-- 두 사람의 집(둘만 본다), 다녀오기 전에도 장소 공개하기. 0040을 실행한 뒤 실행한다. 여러 번 실행해도 괜찮다.
do $$ begin if to_regclass('private.photo_trash') is null then raise exception '먼저 일정 사진 SQL(40번)을 실행해주세요.'; end if; end $$;
-- 본인이 '상대방과 함께 쓰기'를 켰을 때만 남긴다. 주소는 받지 않고, 위치는 100m쯤으로 뭉갠다.
create table if not exists private.homes (user_id uuid primary key references public.profiles (id) on delete cascade, lat numeric(5, 3) not null check (lat between 32 and 39.5), lng numeric(6, 3) not null check (lng between 124 and 132.5), at timestamptz not null default now());
alter table private.homes enable row level security; revoke all on private.homes from public, anon, authenticated;
alter table private.plans add column if not exists home uuid references public.profiles (id) on delete set null;
create index if not exists plans_home on private.plans (home);
create or replace function public.share_home(lat double precision default null, lng double precision default null) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if share_home.lat is null or share_home.lng is null then delete from private.homes h where h.user_id = auth.uid(); return; end if;
  if (share_home.lat between 32 and 39.5 and share_home.lng between 124 and 132.5) is not true then raise exception 'not_found'; end if;
  insert into private.homes as h (user_id, lat, lng) values (auth.uid(), round(share_home.lat::numeric, 3), round(share_home.lng::numeric, 3)) on conflict (user_id) do update set lat = excluded.lat, lng = excluded.lng, at = now();
end $$;
-- 나와, 지금 연결한 상대방. 켜지 않았으면 위치가 비어 있다.
create or replace function public.our_homes() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.nickname, 'mine', p.id = auth.uid(), 'at', case when h.user_id is not null then jsonb_build_object('lat', h.lat, 'lng', h.lng) end) order by p.id <> auth.uid()), '[]')
    from public.profiles p left join private.homes h on h.user_id = p.id where p.id = auth.uid() or exists (select 1 from public.couple_members m where m.couple_id = private.active_couple() and m.user_id = p.id and m.left_at is null));
end $$;

create or replace function public.our_plans() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'day', p.day, 'at', to_char(p.at, 'HH24:MI'), 'memo', p.memo, 'remind', p.remind, 'photos', p.photos, 'home', p.home, 'mine', p.author_id is not distinct from auth.uid(), 'who', w.nickname,
      'place', (select jsonb_build_object('id', x.id, 'name', x.name, 'lat', x.lat, 'lng', x.lng, 'open', x.is_public) from public.places x where x.id = coalesce((select y.merged_into from public.places y where y.id = p.place_id), p.place_id) and x.status <> 'hidden')) order by p.day, p.at nulls first, p.created_at), '[]')
    from (select * from private.plans p where not p.off and (p.owner_id = auth.uid() or p.couple_id = private.active_couple()) order by p.day desc limit 500) p left join public.profiles w on w.id = p.author_id);
end $$;
drop function if exists public.save_plan(text, date, time, uuid, text, int[], uuid, text[]);
create or replace function public.save_plan(title text, day date, at time default null, place uuid default null, memo text default '', remind int[] default '{}', plan uuid default null, photos text[] default null, home uuid default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare t text := btrim(regexp_replace(coalesce(save_plan.title, ''), '\s+', ' ', 'g')); r int[]; cid uuid := private.active_couple(); old private.plans; rid uuid; kr date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles x where x.id = auth.uid() for update; if not found then raise exception 'no_profile'; end if;
  if char_length(t) not between 1 and 40 then raise exception 'empty_plan'; end if;
  if save_plan.day is null or save_plan.day > kr + 1100 then raise exception 'plan_day'; end if;
  if char_length(btrim(coalesce(save_plan.memo, ''))) > 200 then raise exception 'not_found'; end if;
  -- 시간이 있으면 몇 시간 전, 없으면 그날 아침까지 고를 수 있다.
  select coalesce(array_agg(distinct x order by x desc), '{}') into r from unnest(save_plan.remind) x where x in (10080, 4320, 1440) or (save_plan.at is not null and x in (180, 60, 30)) or (save_plan.at is null and x = 0);
  if plan is not null then
    select * into old from private.plans p where p.id = plan and not p.off and (p.owner_id = auth.uid() or p.couple_id = private.active_couple()) for update;
    if old.id is null then raise exception 'not_found'; end if;
  end if;
  if save_plan.day < kr and (old.id is null or save_plan.day <> old.day) then raise exception 'plan_past'; end if;
  if save_plan.place is not null and save_plan.place is distinct from old.place_id and not private.can_see(save_plan.place) then raise exception 'not_found'; end if;
  -- 집은 내 집이나 연결한 상대방 집만 고를 수 있다. 집을 고르면 장소는 비운다.
  if save_plan.home is not null and (save_plan.place is not null or not (save_plan.home = auth.uid() or exists (select 1 from public.couple_members m where m.couple_id = cid and m.user_id = save_plan.home and m.left_at is null))) then raise exception 'not_found'; end if;
  -- 사진은 내가 올린 것이나 이미 붙어 있던 것만 붙인다. 비워서 부르면 그대로 둔다.
  if cardinality(save_plan.photos) > 5 then raise exception 'photo_count'; end if;
  if exists (select 1 from unnest(save_plan.photos) f where f is null or not (f = any (coalesce(old.photos, '{}')) or f ~ ('^' || auth.uid()::text || '/plan_[0-9a-f-]{36}\.jpg$'))) then raise exception 'not_found'; end if;
  if old.id is null then
    if (select count(*) from private.plans p where (p.owner_id = auth.uid() or p.couple_id = private.active_couple()) and not p.off and p.day >= kr) >= 100 then raise exception 'plan_limit'; end if;
    delete from private.plans p where (p.owner_id = auth.uid() or p.couple_id = private.active_couple()) and p.off and p.saved_at < now() - interval '30 days';
    insert into private.plans (owner_id, couple_id, author_id, edited_by, title, day, at, place_id, memo, remind, photos, home)
      values (case when cid is null then auth.uid() end, cid, auth.uid(), auth.uid(), t, save_plan.day, save_plan.at, save_plan.place, btrim(coalesce(save_plan.memo, '')), r, coalesce(save_plan.photos, '{}'), save_plan.home) returning id into rid;
    return rid;
  end if;
  update private.plans p set title = t, day = save_plan.day, at = save_plan.at, place_id = save_plan.place, home = save_plan.home, memo = btrim(coalesce(save_plan.memo, '')), remind = r, photos = coalesce(save_plan.photos, p.photos), edited_by = auth.uid(), saved_at = clock_timestamp() where p.id = plan;
  if (old.day, old.at) is distinct from (save_plan.day, save_plan.at) then delete from private.plan_sent s where s.plan_id = plan; end if;
  -- 하나뿐인 일정의 날짜를 옮기면 그날 코스 공개 예약도 따라간다.
  if old.day <> save_plan.day and not exists (select 1 from private.plans p where not p.off and p.day = old.day and coalesce(p.couple_id, p.owner_id) = coalesce(old.couple_id, old.owner_id)) then
    update private.day_shares h set day = save_plan.day where h.team = coalesce(old.couple_id, old.owner_id) and h.day = old.day and h.state = 'wait' and not exists (select 1 from private.day_shares o where o.team = h.team and o.day = save_plan.day);
  end if;
  return plan;
end $$;
-- 직접 넣은 장소는 다녀오기 전에도 공개할 수 있다. 대표자 승인은 그대로다.
create or replace function public.publish_place(place uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c public.couples;
begin
  c := private.my_couple();
  if c.status <> 'active' then raise exception 'not_connected'; end if;
  if not private.our_place(place, c.id) then raise exception 'not_found'; end if;
  if (select is_public from public.places where id = place) then return 'published'; end if;
  if c.rep_id = auth.uid() then perform private.do_publish(place); return 'published'; end if;
  insert into public.publish_requests (couple_id, place_id, requested_by) values (c.id, place, auth.uid()) on conflict (place_id) do nothing;
  return 'waiting';
end $$;
do $$ declare f text; begin
  foreach f in array array['our_plans()', 'save_plan(text, date, time, uuid, text, int[], uuid, text[], uuid)', 'share_home(double precision, double precision)', 'our_homes()', 'publish_place(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated; grant execute on function public.%1$s to authenticated', f); end loop;
end $$;
notify pgrst, 'reload schema';
