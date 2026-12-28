-- 주소 자동 입력, 사진 피드, 공개 후기. 0007을 실행한 뒤 한 번 실행한다.
-- 피드: 기본은 우리만 본다. 공개로 올리면 로그인한 회원 모두가 본다.
-- 공개 후기: 날짜를 달리해 한 장소에 3번까지. 별점은 한 팀(연결하지 않았으면 한 사람)이 한 표.
-- 연결한 상태에서 서브가 공개로 올리면 대표자가 승인한 뒤에 보인다. 연결을 끊으면 함께 있을 때 공개한 것은 모두 내려간다.
-- 표는 직접 읽거나 쓸 수 없고 아래 함수로만 다룬다.

-- 주소 -----------------------------------------------------------------------
-- 가장 가까운 가게(공공데이터)의 주소로 짐작한다. 네이버 주소 찾기 결과는 저장하지 않는다.
create function public.address_at(lat double precision, lng double precision) returns text
language plpgsql stable security definer set search_path = '' as $$
declare a text; m double precision; r double precision;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  foreach r in array array[0.0015, 0.02] loop
    select p.address, private.meters(p.lat, p.lng, address_at.lat, address_at.lng) into a, m from public.places p
      where p.is_public and p.status = 'open' and p.source = 'open' and p.address <> ''
        and p.lat between address_at.lat - r and address_at.lat + r and p.lng between address_at.lng - r * 1.3 and address_at.lng + r * 1.3
      order by 2 limit 1;
    exit when a is not null;
  end loop;
  if a is null then return ''; end if;
  a := btrim(regexp_replace(split_part(a, ',', 1), '\s*\(.*$', ''));
  -- 바로 옆이면 번지까지, 조금 떨어져 있으면 길 이름까지, 멀면 시·군·구까지만 쓴다.
  if m <= 25 then return a; end if;
  if m <= 200 then return regexp_replace(a, '\s+(지하\s*)?\d[\d-]*$', ''); end if;
  return btrim(split_part(a, ' ', 1) || ' ' || split_part(a, ' ', 2));
end $$;

drop function public.register_place(text, text, double precision, double precision, text, date, date, boolean);
create function public.register_place(name text, category text, lat double precision, lng double precision, link text default '',
  starts_on date default null, ends_on date default null, different boolean default false, address text default '') returns uuid
language plpgsql security definer set search_path = '' as $$
declare pid uuid; s public.similar_row; a text := left(btrim(regexp_replace(coalesce(address, ''), '\s+', ' ', 'g')), 120);
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'no_profile'; end if;
  if (select count(*) from public.places p where p.created_by = auth.uid() and p.created_at > now() - interval '1 day') >= 50 then raise exception 'too_many'; end if;
  select * into s from public.similar_places(register_place.name, register_place.lat, register_place.lng, coalesce(register_place.link, '')) limit 1;
  if s.same_link then raise exception 'same_link'; end if;
  if s.id is not null and not different then raise exception 'similar'; end if;
  insert into public.places (name, category, lat, lng, link, starts_on, ends_on, created_by, address, sido, sigungu)
  values (btrim(register_place.name), register_place.category, register_place.lat, register_place.lng, coalesce(register_place.link, ''),
    register_place.starts_on, register_place.ends_on, auth.uid(), a, split_part(a, ' ', 1), split_part(a, ' ', 2)) returning id into pid;
  insert into public.saves (user_id, place_id) values (auth.uid(), pid);
  return pid;
end $$;

-- 표 ------------------------------------------------------------------------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  couple_id uuid references public.couples (id) on delete set null,
  body text not null default '' check (char_length(body) <= 1000),
  photos text[] not null check (cardinality(photos) between 1 and 5),
  place_id uuid references public.places (id) on delete set null,
  day date not null check (day >= '2000-01-01'),
  is_public boolean not null default false,
  waiting boolean not null default false, -- 대표자 승인을 기다리는 중
  hidden boolean not null default false, -- 신고로 가려진 글
  created_at timestamptz not null default now()
);
create index on public.posts (author_id, created_at desc);
create index on public.posts (created_at desc) where is_public and not waiting and not hidden;
create index on public.posts using gin (photos);
create index on public.posts (place_id);

create table public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (post_id, user_id)
);
create index on public.post_likes (user_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  couple_id uuid references public.couples (id) on delete set null,
  stars int not null check (stars between 1 and 5),
  body text not null default '' check (char_length(body) <= 300),
  visited_on date not null check (visited_on >= '2000-01-01'),
  waiting boolean not null default false,
  down boolean not null default false, -- 연결을 끊어 내려간 후기. 다시 저장하면 올라간다.
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  unique (place_id, author_id, visited_on)
);
create index on public.reviews (author_id);

create table public.content_reports (
  kind text not null check (kind in ('post', 'review')),
  item uuid not null,
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('spam', 'abuse', 'sexual', 'privacy', 'fake', 'other')),
  done_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (kind, item, reporter_id)
);
create table public.blocks (
  user_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, blocked_id), check (user_id <> blocked_id)
);
create index on public.blocks (blocked_id);

alter table public.posts enable row level security;
alter table public.post_likes enable row level security;
alter table public.reviews enable row level security;
alter table public.content_reports enable row level security;
alter table public.blocks enable row level security;
revoke all on public.posts, public.post_likes, public.reviews, public.content_reports, public.blocks from anon, authenticated;

-- 볼 수 있는지 -----------------------------------------------------------------
create function private.is_ours(uid uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select uid = auth.uid() or private.is_partner(uid) $$;
create function private.apart(uid uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.blocks b where (b.user_id = auth.uid() and b.blocked_id = uid) or (b.user_id = uid and b.blocked_id = auth.uid())) $$;
create function private.reported(k text, i uuid) returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.content_reports r where r.kind = k and r.item = i and r.reporter_id = auth.uid()) $$;
create function private.can_see_post(p public.posts) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_ours(p.author_id) or (p.is_public and not p.waiting and not p.hidden and not private.apart(p.author_id) and not private.reported('post', p.id))
$$;

-- 사진 보관함. 파일 이름은 '회원번호/무작위.jpg'. 사진은 글을 볼 수 있는 사람만 볼 수 있다.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos', 'photos', false, 3145728, array['image/jpeg', 'image/webp']) on conflict (id) do nothing;
create function private.can_see_photo(path text) returns boolean language sql stable security definer set search_path = '' as $$
  select split_part(path, '/', 1) = auth.uid()::text or exists (select 1 from public.posts p where p.photos @> array[path] and private.can_see_post(p))
$$;
grant execute on function private.can_see_photo(text) to authenticated;
create policy "피드 사진 보기" on storage.objects for select to authenticated using (bucket_id = 'photos' and private.can_see_photo(name));
create policy "피드 사진 올리기" on storage.objects for insert to authenticated with check (bucket_id = 'photos' and split_part(name, '/', 1) = (select auth.uid())::text);
create policy "피드 사진 지우기" on storage.objects for delete to authenticated using (bucket_id = 'photos' and split_part(name, '/', 1) = (select auth.uid())::text);

-- 공개로 올릴 때 대표자 승인이 필요한지
create function private.needs_ok() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select c.rep_id is distinct from auth.uid() from public.couples c where c.id = private.active_couple()), false)
$$;

-- 피드 -----------------------------------------------------------------------
create function public.save_post(body text, photos text[], day date, open boolean, place uuid default null, post uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare old public.posts; w boolean; f text;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'no_profile'; end if;
  if day is null or day > (now() at time zone 'Asia/Seoul')::date or day < '2000-01-01' then raise exception 'bad_day'; end if;
  if place is not null and not private.can_see(place) then raise exception 'not_found'; end if;
  if coalesce(cardinality(photos), 0) not between 1 and 5 then raise exception 'photo_count'; end if;
  foreach f in array photos loop
    if f !~ ('^' || auth.uid()::text || '/[0-9a-f-]{36}\.(jpg|webp)$') then raise exception 'not_found'; end if;
  end loop;
  w := open and private.needs_ok();
  if post is not null then
    select * into old from public.posts p where p.id = post and p.author_id = auth.uid() for update;
    if old.id is null then raise exception 'not_found'; end if;
    -- 이미 승인받은 글은 내용이 그대로일 때만 승인이 남는다.
    if old.is_public and not old.waiting and old.body = btrim(save_post.body) and old.photos = save_post.photos and old.place_id is not distinct from place then w := false; end if;
    update public.posts p set body = btrim(save_post.body), photos = save_post.photos, day = save_post.day, is_public = open, waiting = w, place_id = place, couple_id = private.active_couple() where p.id = post;
  else
    if (select count(*) from public.posts p where p.author_id = auth.uid() and p.created_at > now() - interval '1 day') >= 30 then raise exception 'too_many_posts'; end if;
    insert into public.posts (author_id, couple_id, body, photos, day, is_public, waiting, place_id)
      values (auth.uid(), private.active_couple(), btrim(save_post.body), save_post.photos, save_post.day, open, w, place);
  end if;
  return case when w then 'waiting' else 'saved' end;
end $$;

-- which: 'us' 우리 글, 'all' 모두의 글. before는 마지막으로 받은 글의 시각.
create function public.feed(which text default 'us', before timestamptz default null, size int default 20) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'mine', p.author_id = auth.uid(), 'ours', private.is_ours(p.author_id), 'nickname', a.nickname, 'character_key', a.character_key,
      'body', p.body, 'photos', p.photos, 'day', p.day, 'is_public', p.is_public, 'waiting', p.waiting, 'hidden', p.hidden, 'created_at', p.created_at,
      -- 비공개 장소는 볼 수 있는 사람에게만 이름을 알려준다.
      'place', (select jsonb_build_object('id', x.id, 'name', x.name, 'category', x.category, 'address', x.address) from public.places x where x.id = p.place_id and x.status <> 'hidden' and (x.is_public or private.can_see(x.id))),
      'likes', (select count(*) from public.post_likes l where l.post_id = p.id), 'liked', exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = auth.uid())) order by p.created_at desc), '[]')
    from (select * from public.posts q where (before is null or q.created_at < before)
        and case when which = 'us' then q.author_id = auth.uid() or private.is_partner(q.author_id) else q.is_public and not q.waiting and not q.hidden and private.can_see_post(q) end
      order by q.created_at desc limit least(greatest(size, 1), 50)) p
    join public.profiles a on a.id = p.author_id);
end $$;

-- 지운 글의 사진 경로를 돌려준다. 파일은 화면에서 지운다.
create function public.delete_post(post uuid) returns text[]
language plpgsql security definer set search_path = '' as $$
declare f text[];
begin
  delete from public.posts p where p.id = post and p.author_id = auth.uid() returning p.photos into f;
  if f is null then raise exception 'not_found'; end if;
  return f;
end $$;

create function public.like_post(post uuid, on_ boolean) returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not exists (select 1 from public.posts p where p.id = post and private.can_see_post(p)) then raise exception 'not_found'; end if;
  if on_ then insert into public.post_likes (post_id, user_id) values (post, auth.uid()) on conflict do nothing;
  else delete from public.post_likes l where l.post_id = post and l.user_id = auth.uid(); end if;
  return (select count(*) from public.post_likes l where l.post_id = post);
end $$;

-- 공개 후기 -------------------------------------------------------------------
create function public.save_review(place uuid, stars int, body text, day date, review uuid default null) returns text
language plpgsql security definer set search_path = '' as $$
declare cid uuid; w boolean; p public.places; old public.reviews; n int;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles where id = auth.uid() for update;
  if not found then raise exception 'no_profile'; end if;
  cid := private.active_couple();
  if cid is not null then perform 1 from public.couples where id = cid for update; end if; -- 둘이 동시에 써도 3번을 넘지 않게 한다.
  select * into p from public.places x where x.id = place and x.status <> 'hidden';
  if p.id is null or not private.can_see(place) then raise exception 'not_found'; end if;
  if not p.is_public then raise exception 'private_place'; end if;
  if stars is null or stars not between 1 and 5 then raise exception 'bad_stars'; end if;
  if day is null or day > (now() at time zone 'Asia/Seoul')::date or day < '2000-01-01' or day < p.starts_on or day > p.ends_on then raise exception 'bad_day'; end if;
  if review is not null then
    select * into old from public.reviews r where r.id = review and r.author_id = auth.uid() and r.place_id = place for update;
    if old.id is null then raise exception 'not_found'; end if;
  end if;
  if exists (select 1 from public.reviews r where r.place_id = place and private.is_ours(r.author_id) and r.visited_on = day and r.id is distinct from review) then raise exception 'same_day'; end if;
  select count(*) into n from public.reviews r where r.place_id = place and private.is_ours(r.author_id);
  if review is null and n >= 3 then raise exception 'review_limit'; end if;
  w := private.needs_ok();
  if review is not null then
    if not old.waiting and not old.down and old.stars = save_review.stars and old.body = btrim(save_review.body) and old.visited_on = day then w := false; end if;
    update public.reviews r set stars = save_review.stars, body = btrim(save_review.body), visited_on = day, waiting = w, down = false, couple_id = cid where r.id = review;
  else
    insert into public.reviews (place_id, author_id, couple_id, stars, body, visited_on, waiting) values (place, auth.uid(), cid, save_review.stars, btrim(save_review.body), day, w);
  end if;
  insert into public.visits (user_id, place_id, visited_on) values (auth.uid(), place, day) on conflict do nothing;
  return case when w then 'waiting' else 'saved' end;
end $$;

-- 평균은 팀마다 먼저 내고, 팀끼리 다시 낸다. 여러 번 써도 한 표다.
create function public.place_reviews(place uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if not private.can_see(place) then raise exception 'not_found'; end if;
  return (with r as (select v.*, coalesce(v.couple_id, v.author_id) team, not (v.waiting or v.down or v.hidden) up,
        rank() over (partition by coalesce(v.couple_id, v.author_id) order by v.visited_on) nth from public.reviews v where v.place_id = place),
      seen as (select * from r where private.is_ours(r.author_id) or (r.up and not private.apart(r.author_id) and not private.reported('review', r.id)))
    select jsonb_build_object('average', (select round(avg(t.s), 1) from (select avg(stars) s from r where up group by team) t), 'teams', (select count(distinct team) from r where up),
      'ours', (select count(*) from r where private.is_ours(author_id)),
      'list', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'mine', s.author_id = auth.uid(), 'ours', private.is_ours(s.author_id), 'nickname', a.nickname, 'character_key', a.character_key, 'stars', s.stars, 'body', s.body,
        'visited_on', s.visited_on, 'nth', s.nth, 'waiting', s.waiting, 'down', s.down, 'hidden', s.hidden) order by private.is_ours(s.author_id) desc, s.visited_on desc)
        from (select * from seen order by private.is_ours(author_id) desc, visited_on desc limit 50) s join public.profiles a on a.id = s.author_id), '[]')));
end $$;

create function public.delete_review(review uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.reviews r where r.id = review and r.author_id = auth.uid();
  if not found then raise exception 'not_found'; end if;
end $$;

-- 승인, 신고, 차단 ---------------------------------------------------------------
create function public.answer_public(kind text, item uuid, agree boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if private.active_couple() is null or private.needs_ok() then raise exception 'rep_only'; end if;
  if kind = 'post' then update public.posts p set waiting = false, is_public = agree where p.id = item and p.waiting and private.is_partner(p.author_id);
  else update public.reviews r set waiting = false, down = not agree where r.id = item and r.waiting and private.is_partner(r.author_id); end if;
  if not found then raise exception 'not_found'; end if;
end $$;

create function private.author_of(kind text, item uuid) returns uuid language sql stable security definer set search_path = '' as $$
  select case when kind = 'post' then (select p.author_id from public.posts p where p.id = item and private.can_see_post(p))
    when kind = 'review' then (select r.author_id from public.reviews r where r.id = item and not (r.waiting or r.down or r.hidden)) end
$$;
-- 서로 다른 세 명이 신고하면 확인할 때까지 가린다. 신고한 사람에게는 바로 보이지 않는다.
create function public.report_content(kind text, item uuid, reason text) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := private.author_of(kind, item);
begin
  if auth.uid() is null or who is null or private.is_ours(who) then raise exception 'not_found'; end if;
  insert into public.content_reports (kind, item, reporter_id, reason) values (report_content.kind, report_content.item, auth.uid(), report_content.reason) on conflict do nothing;
  if (select count(*) from public.content_reports r where r.kind = report_content.kind and r.item = report_content.item and r.done_at is null) >= 3 then
    if report_content.kind = 'post' then update public.posts p set hidden = true where p.id = report_content.item;
    else update public.reviews r set hidden = true where r.id = report_content.item; end if;
  end if;
end $$;
create function public.block_author(kind text, item uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare who uuid := private.author_of(kind, item);
begin
  if auth.uid() is null or who is null or private.is_ours(who) then raise exception 'not_found'; end if;
  insert into public.blocks (user_id, blocked_id) values (auth.uid(), who) on conflict do nothing;
end $$;
create function public.my_blocks() returns table (id uuid, nickname text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nickname from public.blocks b join public.profiles p on p.id = b.blocked_id where b.user_id = auth.uid() order by b.created_at desc
$$;
create function public.unblock(who uuid) returns void language sql security definer set search_path = '' as
$$ delete from public.blocks b where b.user_id = auth.uid() and b.blocked_id = who $$;

-- 연결을 끊거나 장소를 합칠 때 -------------------------------------------------------
create function private.take_down() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.posts set is_public = false, waiting = false where couple_id = new.id and (is_public or waiting);
  update public.reviews set down = true, waiting = false where couple_id = new.id;
  return null;
end $$;
create trigger take_down after update of status on public.couples for each row when (new.status = 'ended' and old.status <> 'ended') execute function private.take_down();

create function private.move_place_content() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.posts set place_id = new.merged_into where place_id = new.id;
  update public.reviews r set place_id = new.merged_into where r.place_id = new.id
    and not exists (select 1 from public.reviews x where x.place_id = new.merged_into and x.author_id = r.author_id and x.visited_on = r.visited_on);
  return null;
end $$;
create trigger move_place_content after update of merged_into on public.places for each row when (new.merged_into is not null) execute function private.move_place_content();

-- 지도: 공개 후기나 공개 글이 있는 가게도 모두에게 보인다 ----------------------------------------
create or replace function public.places_in(south double precision, west double precision, north double precision, east double precision, kind text default '', every boolean default false)
returns setof public.place_row
language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Seoul')::date; ids uuid[]; more uuid[];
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
      where p.source = 'member' and p.is_public and p.status = 'open' and p.lat between south and north and p.lng between west and east
        and (kind = '' or p.category = kind) and (p.ends_on is null or p.ends_on >= today)
      limit 300)
    union
    (select p.id from public.places p
      where p.is_public and p.status = 'open' and p.lat between south and north and p.lng between west and east
        and (kind = '' or p.category = kind) and (p.ends_on is null or p.ends_on >= today)
        and p.id in (select r.place_id from public.reviews r where not (r.waiting or r.down or r.hidden)
          union select f.place_id from public.posts f where f.place_id is not null and f.is_public and not f.waiting and not f.hidden)
      limit 300)) q;
  if every then
    select array_agg(p.id) into more from (
      select x.id from public.places x
      where x.is_public and x.status = 'open' and x.lat between south and north and x.lng between west and east
        and (kind = '' or x.category = kind) and (x.ends_on is null or x.ends_on >= today)
        and not (x.id = any (coalesce(ids, '{}')))
      limit 200) p;
    ids := coalesce(ids, '{}') || coalesce(more, '{}');
  end if;
  return query select * from private.rows_for(coalesce(ids, '{}'));
end $$;

revoke execute on function private.is_ours(uuid), private.apart(uuid), private.reported(text, uuid), private.can_see_post(public.posts), private.needs_ok(), private.author_of(text, uuid), private.take_down(), private.move_place_content() from public, anon, authenticated;
revoke execute on function private.can_see_photo(text) from public, anon;
do $$ declare f text; begin
  foreach f in array array['address_at(double precision, double precision)', 'register_place(text, text, double precision, double precision, text, date, date, boolean, text)',
    'save_post(text, text[], date, boolean, uuid, uuid)', 'feed(text, timestamptz, int)', 'delete_post(uuid)', 'like_post(uuid, boolean)', 'save_review(uuid, int, text, date, uuid)', 'place_reviews(uuid)', 'delete_review(uuid)',
    'answer_public(text, uuid, boolean)', 'report_content(text, uuid, text)', 'block_author(text, uuid)', 'my_blocks()', 'unblock(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated; grant execute on function public.%1$s to authenticated', f);
  end loop;
end $$;
notify pgrst, 'reload schema';
