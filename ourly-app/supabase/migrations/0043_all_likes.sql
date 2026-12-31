-- 받은 좋아요를 글마다 30점에서 끊지 않고 모두 점수로 센다. 지금까지 받은 좋아요도 함께 다시 센다. 여러 번 실행해도 괜찮다.
create or replace function private.scores(reg text, from_ timestamptz default '-infinity') returns table (team text, visits int, likes int, score int)
language sql stable security definer set search_path = '' as $$
  with v as (select private.team_of(k.user_id) t, count(distinct k.place_id)::int n from private.been() k join public.places p on p.id = k.place_id
      where p.status <> 'hidden' and k.at >= from_ and (reg = '전체' or reg = any (private.regions_of(p.sido, p.sigungu))) group by 1),
    l as (select x.t, sum(x.n)::int n from (
        select private.team_of(f.author_id) t, f.id, count(*) n from public.posts f join public.places p on p.id = f.place_id join public.post_likes k on k.post_id = f.id
        where f.is_public and not f.waiting and not f.hidden and not private.no_point(f.author_id, f.place_id) and k.created_at >= from_ and private.team_of(k.user_id) <> private.team_of(f.author_id)
          and (reg = '전체' or reg = any (private.regions_of(p.sido, p.sigungu))) group by 1, 2) x group by 1)
  select t, coalesce(v.n, 0) * 10, coalesce(l.n, 0), coalesce(v.n, 0) * 10 + coalesce(l.n, 0) from v full join l using (t)
$$;
create or replace function public.my_territory() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me text := private.team_of(auth.uid());
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return jsonb_build_object('owned', (select coalesce(jsonb_agg(jsonb_build_object('region', t.region, 'since', t.since) order by t.since desc), '[]') from public.territories t where t.team = me),
    'times', (select count(*) from public.territory_log g where g.team = me),
    'visits', (select count(distinct k.place_id) from private.been() k where private.team_of(k.user_id) = me),
    'likes', (select coalesce(sum(x.n), 0) from (select count(*) n from public.posts f join public.post_likes k on k.post_id = f.id where private.team_of(f.author_id) = me and f.is_public and not f.waiting and not f.hidden and f.place_id is not null and not private.no_point(f.author_id, f.place_id) and private.team_of(k.user_id) <> me group by f.id) x),
    'recent', (select coalesce(jsonb_agg(jsonb_build_object('name', q.name, 'day', q.day, 'area', q.area) order by q.day desc), '[]') from (
      select p.name, min((k.at at time zone 'Asia/Seoul')::date) as day, array_to_string(private.regions_of(p.sido, p.sigungu), ', ') area from private.been() k join public.places p on p.id = k.place_id where private.team_of(k.user_id) = me and p.status <> 'hidden' group by p.id order by 2 desc limit 10) q));
end $$;
revoke execute on function private.scores(text, timestamptz) from public, anon, authenticated;
revoke execute on function public.my_territory() from public, anon, authenticated; grant execute on function public.my_territory() to authenticated;
select private.settle_all();
notify pgrst, 'reload schema';
