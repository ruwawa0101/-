-- 장소 종류 넓히기: 맛집은 음식으로 바꾸고 놀거리와 숙소를 더한다. 0001을 실행한 뒤 한 번 실행한다.
alter table public.couple_places drop constraint couple_places_category_check;
update public.couple_places set category = '음식' where category = '맛집';
update public.public_places set category = '음식' where category = '맛집';
alter table public.couple_places add constraint couple_places_category_check
  check (category in ('음식', '카페', '놀거리', '숙소', '전시', '산책', '팝업'));
