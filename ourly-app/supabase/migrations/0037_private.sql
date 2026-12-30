-- 비공개 계정: 프로필만 보이고 글과 지도는 서로 팔로우한 회원에게만 보인다. 여러 번 실행해도 괜찮다.
do $$ begin if to_regclass('private.open_prefs') is null then raise exception '먼저 30번 SQL까지 실행해주세요.'; end if; end $$;
alter table private.open_prefs drop constraint if exists open_prefs_posts_check; alter table private.open_prefs add constraint open_prefs_posts_check check (posts in ('all', 'fans', 'mutual', 'none'));
alter table private.open_prefs drop constraint if exists open_prefs_map_check; alter table private.open_prefs add constraint open_prefs_map_check check (map in ('all', 'fans', 'mutual', 'none'));
create or replace function private.open_to(who uuid, what text) returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_ours(who) or (not private.apart(who) and (select bool_and(case q.v when 'all' then true when 'fans' then exists (select 1 from public.follows f where f.user_id = auth.uid() and f.target_id = any (private.team_ids(who)))
      -- 서로 팔로우: 보는 사람이 우리를, 우리 중 한 명이 보는 사람을 팔로우한다.
      when 'mutual' then exists (select 1 from public.follows f where f.user_id = auth.uid() and f.target_id = any (private.team_ids(who))) and exists (select 1 from public.follows f where f.user_id = any (private.team_ids(who)) and f.target_id = any (private.team_ids(auth.uid()))) else false end)
    from (select case what when 'map' then coalesce(o.map, 'none') else coalesce(o.posts, 'all') end v from unnest(private.us_of(who)) u left join private.open_prefs o on o.user_id = u) q))
$$;
create or replace function public.my_open() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return jsonb_build_object('mutual', true, 'posts', coalesce((select o.posts from private.open_prefs o where o.user_id = auth.uid()), 'all'), 'map', coalesce((select o.map from private.open_prefs o where o.user_id = auth.uid()), 'none'),
    'partner', (select jsonb_build_object('posts', coalesce(o.posts, 'all'), 'map', coalesce(o.map, 'none')) from unnest(private.us_of(auth.uid())) u left join private.open_prefs o on o.user_id = u where u <> auth.uid() limit 1));
end $$;
create or replace function public.set_open(what text, value text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if what not in ('posts', 'map') or value not in ('all', 'fans', 'mutual', 'none') then raise exception 'not_found'; end if;
  insert into private.open_prefs (user_id) values (auth.uid()) on conflict do nothing;
  if what = 'map' then update private.open_prefs o set map = value where o.user_id = auth.uid(); else update private.open_prefs o set posts = value where o.user_id = auth.uid(); end if;
end $$;
create or replace function public.member(who uuid) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare ids uuid[] := private.team_ids(who);
begin
  if auth.uid() is null or not private.can_meet(who) then raise exception 'not_found'; end if;
  return (select jsonb_build_object('id', a.id, 'nickname', a.nickname, 'character_key', a.character_key, 'ours', private.is_ours(who), 'mine', who = auth.uid(), 'theme', a.theme, 'about', private.about_of(a.id), 'map', private.open_to(a.id, 'map'), 'closed', not private.open_to(a.id, 'posts'),
    'private', (select bool_or(o.posts = 'mutual') and not bool_or(o.posts = 'none') from private.open_prefs o where o.user_id = any (private.us_of(a.id))) is true, 'follows_me', exists (select 1 from public.follows f where f.user_id = any (private.team_ids(a.id)) and f.target_id = any (private.team_ids(auth.uid()))), 'tier', private.tier_of(a.id), 'hidden', a.look_hidden,
    'bio', case when not a.look_hidden or private.is_ours(who) then a.bio else '' end, 'cover', case when not a.look_hidden or private.is_ours(who) then a.cover end,
    'following', exists (select 1 from public.follows f where f.user_id = auth.uid() and f.target_id = any (ids)),
    'followers', (select count(distinct f.user_id) from public.follows f where f.target_id = any (ids)), 'followings', (select count(distinct f.target_id) from public.follows f where f.user_id = any (ids)),
    'ig', case when not a.look_hidden or private.is_ours(who) then a.ig else '' end, 'yt', case when not a.look_hidden or private.is_ours(who) then a.yt else '' end, 'team', private.team_look(who),
    'posts', (select count(*) from public.posts p where p.author_id = any (ids) and p.is_public and not p.waiting and not p.hidden and private.open_to(a.id, 'posts'))) || private.face(a) from public.profiles a where a.id = who);
end $$;

do $$ declare f text; begin
  foreach f in array array['my_open()', 'set_open(text, text)', 'member(uuid)'] loop execute format('revoke execute on function public.%s from public, anon, authenticated; grant execute on function public.%1$s to authenticated', f); end loop;
  revoke execute on function private.open_to(uuid, text) from public, anon, authenticated;
end $$;
notify pgrst, 'reload schema';
