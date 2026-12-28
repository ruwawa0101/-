-- 지도에는 회원이 등록해 공개한 곳과 우리 장소만 보인다. 0006을 실행한 뒤 한 번 실행한다.
-- 공공데이터 가게는 검색, 추천, 뽑기에서 쓰고, 지도에서는 '주변 가게도 보기'(every)를 켰을 때만 나온다.
-- 남이 저장한 곳은 보여주지 않는다. 저장과 버킷은 우리 둘만 보는 기록이다.

create index if not exists places_member on public.places (lat, lng) where source = 'member' and is_public and status = 'open';
create index if not exists places_merged on public.places (merged_into) where merged_into is not null;

drop function public.places_in(double precision, double precision, double precision, double precision, text);
create function public.places_in(south double precision, west double precision, north double precision, east double precision, kind text default '', every boolean default false)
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
revoke execute on function public.places_in(double precision, double precision, double precision, double precision, text, boolean) from public, anon, authenticated;
grant execute on function public.places_in(double precision, double precision, double precision, double precision, text, boolean) to authenticated;
notify pgrst, 'reload schema';
