-- 방문 인증을 없앤다. 회원의 위치를 받던 함수가 사라진다. 예전에 인증해서 얻은 점수는 그대로 둔다. 여러 번 실행해도 괜찮다.
drop function if exists public.check_in(uuid, double precision, double precision, double precision);
drop function if exists public.check_in_here(uuid);
-- 이제 다녀온 곳 점수는 피드 글로만 쌓인다. 글 점수를 끄는 버튼은 없애고, 꺼져 있었다면 켠다.
drop function if exists public.set_post_points(boolean);
do $$ begin
  update private.settings set post_points = true where one and not post_points;
  if found then perform private.settle_all(); end if;
end $$;
notify pgrst, 'reload schema';
