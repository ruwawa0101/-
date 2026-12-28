-- 버킷 카테고리. 0005를 실행한 뒤 한 번 실행한다.
-- 회원이 직접 이름을 붙이는 묶음이다. 한 장소를 여러 카테고리에 담을 수 있다.
--   연결 전에 만들면 나만 보고(owner_id), 연결한 뒤에 만들면 둘이 함께 보고 고친다(couple_id).
--   카테고리를 지워도 장소와 후기는 남는다.

create table public.bucket_categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete cascade,
  couple_id uuid references public.couples (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 12),
  created_at timestamptz not null default now(),
  check ((owner_id is null) <> (couple_id is null))
);
-- 띄어쓰기와 대소문자만 다른 이름은 같은 이름으로 본다.
create unique index bucket_categories_owner on public.bucket_categories (owner_id, lower(regexp_replace(name, '\s', '', 'g')));
create unique index bucket_categories_couple on public.bucket_categories (couple_id, lower(regexp_replace(name, '\s', '', 'g')));

create table public.bucket_category_places (
  category_id uuid not null references public.bucket_categories (id) on delete cascade,
  place_id uuid not null references public.places (id) on delete cascade,
  primary key (category_id, place_id)
);
create index on public.bucket_category_places (place_id);

-- 표를 직접 읽거나 쓸 수 없고, 아래 함수로만 다룬다.
alter table public.bucket_categories enable row level security;
alter table public.bucket_category_places enable row level security;
revoke all on public.bucket_categories, public.bucket_category_places from anon, authenticated;

create function public.our_bucket_categories() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'personal', c.owner_id is not null,
    'places', (select coalesce(jsonb_agg(i.place_id), '[]') from public.bucket_category_places i where i.category_id = c.id)) order by c.created_at, c.id), '[]')
    from public.bucket_categories c where c.owner_id = auth.uid() or c.couple_id = private.active_couple());
end $$;

-- 바뀐 장소만 받는다. 둘이 동시에 고쳐도 상대방이 담은 장소가 빠지지 않는다. title이 비어 있으면(null) 이름은 그대로 둔다.
create function public.save_bucket_category(title text, added uuid[] default '{}', removed uuid[] default '{}', category uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare cid uuid := private.active_couple(); target uuid := category; pid uuid; t text := btrim(regexp_replace(title, '\s+', ' ', 'g'));
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'no_profile'; end if;
  begin
    if target is null then
      if (select count(*) from public.bucket_categories c where c.owner_id = auth.uid() or c.couple_id = cid) >= 20 then raise exception 'category_limit'; end if;
      insert into public.bucket_categories (owner_id, couple_id, name) values (case when cid is null then auth.uid() end, cid, t) returning id into target;
    else
      update public.bucket_categories c set name = coalesce(t, c.name) where c.id = target and (c.owner_id = auth.uid() or c.couple_id = cid);
      if not found then raise exception 'not_found'; end if;
    end if;
  exception when unique_violation then raise exception 'same_category';
  end;
  delete from public.bucket_category_places i where i.category_id = target and i.place_id = any (coalesce(removed, '{}'));
  foreach pid in array coalesce(added, '{}') loop
    if not private.can_see(pid) then raise exception 'not_found'; end if;
    insert into public.bucket_category_places (category_id, place_id) values (target, pid) on conflict do nothing;
  end loop;
  -- 아직 저장하지 않은 장소를 담으면 버킷에도 보이도록 저장한다.
  insert into public.saves (user_id, place_id) select auth.uid(), x from unnest(coalesce(added, '{}')) x
    where x not in (select p.id from public.our_places() p) on conflict do nothing;
  return target;
end $$;

create function public.delete_bucket_category(category uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.bucket_categories c where c.id = category and (c.owner_id = auth.uid() or c.couple_id = private.active_couple());
  if not found then raise exception 'not_found'; end if;
end $$;

-- 혼자 쓰던 카테고리를 둘이 쓰는 것으로 바꾼다. 저절로 바뀌는 일은 없다.
create function public.share_bucket_category(category uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare cid uuid := private.active_couple();
begin
  if cid is null then raise exception 'not_connected'; end if;
  update public.bucket_categories set owner_id = null, couple_id = cid where id = category and owner_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
exception when unique_violation then raise exception 'same_category';
end $$;

-- 관리자가 겹친 장소를 합치면 카테고리에 담긴 장소도 따라 옮긴다.
create function private.move_category_places() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.bucket_category_places (category_id, place_id)
    select category_id, new.merged_into from public.bucket_category_places where place_id = new.id on conflict do nothing;
  delete from public.bucket_category_places where place_id = new.id;
  return null;
end $$;
create trigger move_category_places after update of merged_into on public.places
  for each row when (new.merged_into is not null) execute function private.move_category_places();

revoke execute on function private.move_category_places() from public, anon, authenticated;
revoke execute on function public.our_bucket_categories(), public.save_bucket_category(text, uuid[], uuid[], uuid), public.delete_bucket_category(uuid), public.share_bucket_category(uuid) from public, anon, authenticated;
grant execute on function public.our_bucket_categories(), public.save_bucket_category(text, uuid[], uuid[], uuid), public.delete_bucket_category(uuid), public.share_bucket_category(uuid) to authenticated;
