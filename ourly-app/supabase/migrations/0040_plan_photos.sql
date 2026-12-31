-- 일정에 표 사진 붙이기. 우리만 본다. 0031을 실행한 뒤 실행한다. 여러 번 실행해도 괜찮다.
do $$ begin if to_regclass('private.plans') is null then raise exception '먼저 데이트 일정 SQL(31번)을 실행해주세요.'; end if; end $$;
alter table private.plans add column if not exists photos text[] not null default '{}';
create index if not exists plans_photos on private.plans using gin (photos);
-- 일정에서 뺀 사진. 파일은 앱이 지우고, 지운 뒤 이 줄도 없앤다.
create table if not exists private.photo_trash (path text primary key, couple_id uuid, at timestamptz not null default now());
create index if not exists photo_trash_couple on private.photo_trash (couple_id);
alter table private.photo_trash enable row level security; revoke all on private.photo_trash from public, anon, authenticated;
create or replace function private.plan_photos_out() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.off then new.photos := '{}'; end if;
  insert into private.photo_trash (path, couple_id) select f, old.couple_id from unnest(old.photos) f where tg_op = 'DELETE' or not (f = any (new.photos)) on conflict (path) do nothing;
  if tg_op = 'DELETE' then return old; end if;
  delete from private.photo_trash t where t.path = any (new.photos); -- 다시 붙인 사진은 지우지 않는다
  return new;
end $$;
drop trigger if exists photos_out on private.plans; create trigger photos_out before update or delete on private.plans for each row execute function private.plan_photos_out();

-- 일정 사진은 우리 둘만 본다. 연결을 끊으면 상대방이 올린 사진은 보이지 않는다.
create or replace function private.our_plan_photo(path text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.plans p where p.photos @> array[path] and not p.off and (p.owner_id = auth.uid() or p.couple_id = private.active_couple()))
$$;
create or replace function private.my_trash(path text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.photo_trash t where t.path = my_trash.path and (split_part(t.path, '/', 1) = auth.uid()::text or t.couple_id = private.active_couple()))
$$;
create or replace function private.can_see_photo(path text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.photo_ok(b.f) or private.our_plan_photo(b.f) or private.my_trash(b.f) from (select regexp_replace(path, '_t\.jpg$', '.jpg') f) b
$$;
drop policy if exists "뺀 일정 사진 지우기" on storage.objects;
create policy "뺀 일정 사진 지우기" on storage.objects for delete to authenticated using (bucket_id = 'photos' and private.my_trash(regexp_replace(name, '_t\.jpg$', '.jpg')));
-- 지울 파일 목록. 이미 지워진 것은 여기에서 정리한다.
create or replace function public.photo_trash() returns text[] language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  delete from private.photo_trash t where private.my_trash(t.path) and not exists (select 1 from storage.objects o where o.bucket_id = 'photos' and o.name in (t.path, regexp_replace(t.path, '\.jpg$', '_t.jpg')));
  return (select coalesce(array_agg(t.path), '{}') from (select x.path from private.photo_trash x where private.my_trash(x.path) order by x.at limit 50) t);
end $$;

create or replace function public.our_plans() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'title', p.title, 'day', p.day, 'at', to_char(p.at, 'HH24:MI'), 'memo', p.memo, 'remind', p.remind, 'photos', p.photos, 'mine', p.author_id is not distinct from auth.uid(), 'who', w.nickname,
      'place', (select jsonb_build_object('id', x.id, 'name', x.name, 'lat', x.lat, 'lng', x.lng, 'open', x.is_public) from public.places x where x.id = coalesce((select y.merged_into from public.places y where y.id = p.place_id), p.place_id) and x.status <> 'hidden')) order by p.day, p.at nulls first, p.created_at), '[]')
    from (select * from private.plans p where not p.off and (p.owner_id = auth.uid() or p.couple_id = private.active_couple()) order by p.day desc limit 500) p left join public.profiles w on w.id = p.author_id);
end $$;
drop function if exists public.save_plan(text, date, time, uuid, text, int[], uuid);
drop function if exists public.save_plan(text, date, time, uuid, text, int[], uuid, text[], uuid);
create or replace function public.save_plan(title text, day date, at time default null, place uuid default null, memo text default '', remind int[] default '{}', plan uuid default null, photos text[] default null) returns uuid language plpgsql security definer set search_path = '' as $$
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
  -- 사진은 내가 올린 것이나 이미 붙어 있던 것만 붙인다. 비워서 부르면 그대로 둔다.
  if cardinality(save_plan.photos) > 5 then raise exception 'photo_count'; end if;
  if exists (select 1 from unnest(save_plan.photos) f where f is null or not (f = any (coalesce(old.photos, '{}')) or f ~ ('^' || auth.uid()::text || '/plan_[0-9a-f-]{36}\.jpg$'))) then raise exception 'not_found'; end if;
  if old.id is null then
    if (select count(*) from private.plans p where (p.owner_id = auth.uid() or p.couple_id = private.active_couple()) and not p.off and p.day >= kr) >= 100 then raise exception 'plan_limit'; end if;
    delete from private.plans p where (p.owner_id = auth.uid() or p.couple_id = private.active_couple()) and p.off and p.saved_at < now() - interval '30 days';
    insert into private.plans (owner_id, couple_id, author_id, edited_by, title, day, at, place_id, memo, remind, photos)
      values (case when cid is null then auth.uid() end, cid, auth.uid(), auth.uid(), t, save_plan.day, save_plan.at, save_plan.place, btrim(coalesce(save_plan.memo, '')), r, coalesce(save_plan.photos, '{}')) returning id into rid;
    return rid;
  end if;
  update private.plans p set title = t, day = save_plan.day, at = save_plan.at, place_id = save_plan.place, memo = btrim(coalesce(save_plan.memo, '')), remind = r, photos = coalesce(save_plan.photos, p.photos), edited_by = auth.uid(), saved_at = clock_timestamp() where p.id = plan;
  if (old.day, old.at) is distinct from (save_plan.day, save_plan.at) then delete from private.plan_sent s where s.plan_id = plan; end if;
  -- 하나뿐인 일정의 날짜를 옮기면 그날 코스 공개 예약도 따라간다.
  if old.day <> save_plan.day and not exists (select 1 from private.plans p where not p.off and p.day = old.day and coalesce(p.couple_id, p.owner_id) = coalesce(old.couple_id, old.owner_id)) then
    update private.day_shares h set day = save_plan.day where h.team = coalesce(old.couple_id, old.owner_id) and h.day = old.day and h.state = 'wait' and not exists (select 1 from private.day_shares o where o.team = h.team and o.day = save_plan.day);
  end if;
  return plan;
end $$;
do $$ declare f text; begin
  foreach f in array array['our_plans()', 'save_plan(text, date, time, uuid, text, int[], uuid, text[])', 'photo_trash()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated; grant execute on function public.%1$s to authenticated', f); end loop;
  foreach f in array array['plan_photos_out()', 'our_plan_photo(text)'] loop execute format('revoke execute on function private.%s from public, anon, authenticated', f); end loop;
  foreach f in array array['my_trash(text)', 'can_see_photo(text)'] loop execute format('revoke execute on function private.%s from public, anon; grant execute on function private.%1$s to authenticated', f); end loop;
end $$;
notify pgrst, 'reload schema';
