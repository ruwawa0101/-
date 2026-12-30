-- 메모 제목, 카드에서 바로 한 줄씩 더하고 지우기. 여러 번 실행해도 괜찮다.
do $$ begin if to_regclass('private.memos') is null then raise exception '먼저 메모장 SQL(35번)을 실행해주세요.'; end if; end $$;
alter table private.memos add column if not exists title text not null default '';
alter table private.memos drop constraint if exists memos_title_check; alter table private.memos add constraint memos_title_check check (char_length(title) <= 40);
alter table private.memos drop constraint if exists memos_body_check; alter table private.memos add constraint memos_body_check check (char_length(body) <= 2400);
create or replace function public.our_memos(size int default 300) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'title', m.title, 'body', m.body, 'checklist', m.checklist, 'pinned', m.pinned, 'color', m.color, 'ver', m.ver, 'shared', m.couple_id is not null, 'mine', m.author_id is not distinct from auth.uid(), 'who', e.nickname, 'me', m.edited_by is not distinct from auth.uid(), 'at', m.saved_at) order by m.pinned desc, m.saved_at desc, m.id), '[]')
    from (select * from private.memos x where x.owner_id = auth.uid() or x.couple_id = private.active_couple() order by x.pinned desc, x.saved_at desc, x.id limit least(greatest(coalesce(our_memos.size, 300), 1), 300)) m left join public.profiles e on e.id = m.edited_by);
end $$;
drop function if exists public.save_memo(text, boolean, boolean, int, boolean, uuid, int);
create or replace function public.save_memo(body text, checklist boolean default false, pinned boolean default false, color int default 0, shared boolean default true, memo uuid default null, ver int default null, title text default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare h text := btrim(regexp_replace(save_memo.title, '\s+', ' ', 'g')); t text := btrim(replace(coalesce(save_memo.body, ''), chr(13), ''), E' \n\t'); cid uuid := case when save_memo.shared then private.active_couple() end; old private.memos; rid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles x where x.id = auth.uid() for update; if not found then raise exception 'no_profile'; end if;
  if char_length(coalesce(h, '')) > 40 or char_length(t) > 2400 then raise exception 'memo_long'; end if;
  if t ~ '^(✓ ?|\s)*$' then t := ''; end if;
  if coalesce(save_memo.color, 0) not between 0 and 4 then raise exception 'not_found'; end if;
  if memo is null then
    if t = '' and coalesce(h, '') = '' then raise exception 'empty_memo'; end if;
    if (select count(*) from private.memos m where m.owner_id = auth.uid() or m.couple_id = private.active_couple()) >= 300 then raise exception 'memo_limit'; end if;
    insert into private.memos (owner_id, couple_id, author_id, edited_by, title, body, checklist, pinned, color) values (case when cid is null then auth.uid() end, cid, auth.uid(), auth.uid(), coalesce(h, ''), t, coalesce(save_memo.checklist, false), coalesce(save_memo.pinned, false), coalesce(save_memo.color, 0)) returning id into rid;
    return rid;
  end if;
  select * into old from private.memos m where m.id = memo and (m.owner_id = auth.uid() or m.couple_id = private.active_couple()) for update;
  if old.id is null then raise exception 'not_found'; end if;
  if old.ver is distinct from save_memo.ver then raise exception 'memo_changed'; end if;
  if (old.couple_id is null) <> (cid is null) and old.author_id is distinct from auth.uid() then raise exception 'memo_owner'; end if;
  -- 제목을 보내지 않으면(이전 화면) 제목은 그대로 둔다.
  h := coalesce(h, old.title); if t = '' and h = '' then raise exception 'empty_memo'; end if;
  update private.memos m set title = h, body = t, checklist = coalesce(save_memo.checklist, false), pinned = coalesce(save_memo.pinned, false), color = coalesce(save_memo.color, 0), couple_id = cid, owner_id = case when cid is null then auth.uid() end, edited_by = auth.uid(), ver = m.ver + 1, saved_at = clock_timestamp() where m.id = memo;
  return memo;
end $$;
-- 한 줄 더하기. at을 정하면 그 자리에, 비우면 맨 아래에 넣는다. done은 지운 줄을 되돌릴 때 쓴다.
create or replace function public.add_memo_line(memo uuid, item text, at int default null, done boolean default false) returns void language plpgsql security definer set search_path = '' as $$
declare old private.memos; a text[]; x text := btrim(regexp_replace(btrim(regexp_replace(coalesce(item, ''), '\s+', ' ', 'g')), '^(✓ ?)+', '')); n int;
begin
  select * into old from private.memos m where m.id = memo and (m.owner_id = auth.uid() or m.couple_id = private.active_couple()) for update;
  if old.id is null then raise exception 'not_found'; end if;
  if x = '' then raise exception 'empty_memo'; end if;
  a := string_to_array(old.body, chr(10)); n := cardinality(a); n := least(greatest(coalesce(add_memo_line.at, n + 1), 1), n + 1);
  a := a[1:n - 1] || (case when old.checklist and done then '✓ ' else '' end || x) || a[n:];
  if char_length(array_to_string(a, chr(10))) > 2400 then raise exception 'memo_long'; end if;
  update private.memos m set body = array_to_string(a, chr(10)), ver = m.ver + 1, edited_by = auth.uid(), saved_at = clock_timestamp() where m.id = memo;
end $$;
-- 한 줄 지우기. 그사이 줄이 바뀌었으면 다른 줄을 지우지 않는다. 마지막 줄을 지워도 메모는 남는다.
create or replace function public.drop_memo_line(memo uuid, line int, item text) returns void language plpgsql security definer set search_path = '' as $$
declare old private.memos; a text[];
begin
  select * into old from private.memos m where m.id = memo and (m.owner_id = auth.uid() or m.couple_id = private.active_couple()) for update;
  if old.id is null then raise exception 'not_found'; end if;
  a := string_to_array(old.body, chr(10));
  if line is null or line not between 1 and cardinality(a) or regexp_replace(a[line], '^✓ ', '') is distinct from item then raise exception 'memo_changed'; end if;
  a := a[1:line - 1] || a[line + 1:];
  update private.memos m set body = array_to_string(a, chr(10)), ver = m.ver + 1, edited_by = auth.uid(), saved_at = clock_timestamp() where m.id = memo;
end $$;
create or replace function public.export_mine() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); cid uuid := private.active_couple();
begin
  if me is null then raise exception 'not_signed_in'; end if;
  return jsonb_build_object('at', now(), 'me', (select jsonb_build_object('nickname', p.nickname, 'birthday', p.birthday, 'bio', p.bio) from public.profiles p where p.id = me),
    'couple', (select jsonb_build_object('name', c.name, 'since', c.since, 'wed', c.wed) from public.couples c where c.id = cid),
    'posts', (select coalesce(jsonb_agg(jsonb_build_object('day', p.day, 'body', p.body, 'photos', p.photos, 'videos', p.videos, 'tags', p.tags, 'place', x.name, 'address', coalesce(nullif(p.address, ''), x.address), 'open', p.is_public) order by p.day desc, p.created_at desc), '[]') from public.posts p left join public.places x on x.id = p.place_id where p.author_id = me),
    'visits', (select coalesce(jsonb_agg(jsonb_build_object('day', v.visited_on, 'place', x.name, 'address', x.address) order by v.visited_on desc), '[]') from public.visits v join public.places x on x.id = v.place_id where v.user_id = me),
    'saves', (select coalesce(jsonb_agg(jsonb_build_object('place', x.name, 'address', x.address) order by x.name), '[]') from public.saves v join public.places x on x.id = v.place_id where v.user_id = me),
    'reviews', (select coalesce(jsonb_agg(jsonb_build_object('day', r.visited_on, 'place', x.name, 'stars', r.stars, 'body', r.body) order by r.visited_on desc), '[]') from public.reviews r join public.places x on x.id = r.place_id where r.author_id = me),
    'notes', (select coalesce(jsonb_agg(jsonb_build_object('day', n.visited_on, 'place', x.name, 'body', n.body) order by n.visited_on desc), '[]') from public.bucket_notes n join public.places x on x.id = n.place_id where n.author_id = me),
    'todos', (select coalesce(jsonb_agg(jsonb_build_object('title', t.title, 'day', (select c.day from public.bucket_todo_checks c where c.todo_id = t.id and c.user_id = me)) order by t.created_at desc), '[]') from public.bucket_todos t where t.owner_id = me or t.couple_id = cid),
    'talks', (select coalesce(jsonb_agg(jsonb_build_object('day', (t.created_at at time zone 'Asia/Seoul')::date, 'title', t.title, 'body', t.body, 'anon', t.anon) order by t.created_at desc), '[]') from private.talks t where t.author_id = me),
    'plans', (select coalesce(jsonb_agg(jsonb_build_object('day', p.day, 'at', to_char(p.at, 'HH24:MI'), 'title', p.title, 'memo', p.memo) order by p.day desc), '[]') from private.plans p where not p.off and (p.owner_id = me or p.couple_id = cid)),
    'memos', (select coalesce(jsonb_agg(jsonb_build_object('day', (m.saved_at at time zone 'Asia/Seoul')::date, 'title', m.title, 'body', m.body, 'shared', m.couple_id is not null) order by m.saved_at desc), '[]') from private.memos m where m.owner_id = me or m.couple_id = cid),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', a.on_date, 'title', a.title) order by a.on_date), '[]') from public.anniversaries a where a.couple_id = cid),
    'courses', (select coalesce(jsonb_agg(jsonb_build_object('title', c.title, 'day', coalesce(c.done_on, c.on_date), 'stops', (select coalesce(jsonb_agg(x.name order by s.position), '[]') from public.course_stops s join public.places x on x.id = s.place_id where s.course_id = c.id)) order by c.created_at desc), '[]') from public.courses c where c.owner_id = me));
end $$;
do $$ declare f text; begin
  foreach f in array array['our_memos(int)', 'save_memo(text, boolean, boolean, int, boolean, uuid, int, text)', 'add_memo_line(uuid, text, int, boolean)', 'drop_memo_line(uuid, int, text)', 'export_mine()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated; grant execute on function public.%1$s to authenticated', f); end loop;
end $$;
notify pgrst, 'reload schema';
