-- 우리 메모장. 연결 중이면 둘이 함께 쓰고, '나만 보기' 메모는 쓴 사람만 본다. 여러 번 실행해도 괜찮다.
do $$ begin if to_regclass('private.plans') is null or to_regclass('private.talks') is null then raise exception '먼저 32번 SQL까지 실행해주세요.'; end if; end $$;
create table if not exists private.memos (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id) on delete cascade, couple_id uuid references public.couples (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null, edited_by uuid references public.profiles (id) on delete set null,
  body text not null check (char_length(btrim(body)) between 1 and 2400), checklist boolean not null default false, pinned boolean not null default false, color int not null default 0 check (color between 0 and 4),
  ver int not null default 1, created_at timestamptz not null default now(), saved_at timestamptz not null default now(),
  check ((owner_id is null) <> (couple_id is null)));
create index if not exists memos_owner on private.memos (owner_id, saved_at); create index if not exists memos_couple on private.memos (couple_id, saved_at);
create index if not exists memos_author on private.memos (author_id); create index if not exists memos_editor on private.memos (edited_by);
alter table private.memos enable row level security; revoke all on private.memos from public, anon, authenticated;

create or replace function public.our_memos(size int default 300) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'checklist', m.checklist, 'pinned', m.pinned, 'color', m.color, 'ver', m.ver, 'shared', m.couple_id is not null, 'mine', m.author_id is not distinct from auth.uid(), 'who', e.nickname, 'me', m.edited_by is not distinct from auth.uid(), 'at', m.saved_at) order by m.pinned desc, m.saved_at desc, m.id), '[]')
    from (select * from private.memos x where x.owner_id = auth.uid() or x.couple_id = private.active_couple() order by x.pinned desc, x.saved_at desc, x.id limit least(greatest(coalesce(our_memos.size, 300), 1), 300)) m left join public.profiles e on e.id = m.edited_by);
end $$;
-- 새로 쓰거나 고친다. 그사이 상대방이 고쳤으면 덮어쓰지 않는다. 함께 쓰는 메모를 나만 보기로 바꾸는 것은 쓴 사람만 할 수 있다.
create or replace function public.save_memo(body text, checklist boolean default false, pinned boolean default false, color int default 0, shared boolean default true, memo uuid default null, ver int default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare t text := btrim(replace(coalesce(save_memo.body, ''), chr(13), ''), E' \n\t'); cid uuid := case when save_memo.shared then private.active_couple() end; old private.memos; rid uuid;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles x where x.id = auth.uid() for update; if not found then raise exception 'no_profile'; end if;
  if char_length(t) not between 1 and 2400 or t ~ '^(✓ ?|\s)*$' then raise exception 'empty_memo'; end if;
  if coalesce(save_memo.color, 0) not between 0 and 4 then raise exception 'not_found'; end if;
  if memo is null then
    if (select count(*) from private.memos m where m.owner_id = auth.uid() or m.couple_id = private.active_couple()) >= 300 then raise exception 'memo_limit'; end if;
    insert into private.memos (owner_id, couple_id, author_id, edited_by, body, checklist, pinned, color) values (case when cid is null then auth.uid() end, cid, auth.uid(), auth.uid(), t, coalesce(save_memo.checklist, false), coalesce(save_memo.pinned, false), coalesce(save_memo.color, 0)) returning id into rid;
    return rid;
  end if;
  select * into old from private.memos m where m.id = memo and (m.owner_id = auth.uid() or m.couple_id = private.active_couple()) for update;
  if old.id is null then raise exception 'not_found'; end if;
  if old.ver is distinct from save_memo.ver then raise exception 'memo_changed'; end if;
  if (old.couple_id is null) <> (cid is null) and old.author_id is distinct from auth.uid() then raise exception 'memo_owner'; end if;
  update private.memos m set body = t, checklist = coalesce(save_memo.checklist, false), pinned = coalesce(save_memo.pinned, false), color = coalesce(save_memo.color, 0), couple_id = cid, owner_id = case when cid is null then auth.uid() end, edited_by = auth.uid(), ver = m.ver + 1, saved_at = clock_timestamp() where m.id = memo;
  return memo;
end $$;
-- 체크리스트 한 줄을 채우거나 비운다. 끝낸 줄은 '✓ '로 시작한다. 둘이 다른 줄을 동시에 눌러도 서로 지우지 않는다.
create or replace function public.tick_memo(memo uuid, line int, item text, done boolean) returns void language plpgsql security definer set search_path = '' as $$
declare old private.memos; a text[];
begin
  select * into old from private.memos m where m.id = memo and m.checklist and (m.owner_id = auth.uid() or m.couple_id = private.active_couple()) for update;
  if old.id is null then raise exception 'not_found'; end if;
  a := string_to_array(old.body, chr(10));
  if line is null or line not between 1 and cardinality(a) or regexp_replace(a[line], '^✓ ', '') is distinct from item then raise exception 'memo_changed'; end if;
  a[line] := case when done then '✓ ' else '' end || item;
  if char_length(array_to_string(a, chr(10))) > 2400 then raise exception 'memo_long'; end if;
  update private.memos m set body = array_to_string(a, chr(10)), ver = m.ver + 1, edited_by = auth.uid() where m.id = memo;
end $$;
create or replace function public.pin_memo(memo uuid, pinned boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  update private.memos m set pinned = coalesce(pin_memo.pinned, false) where m.id = memo and (m.owner_id = auth.uid() or m.couple_id = private.active_couple()); if not found then raise exception 'not_found'; end if;
end $$;
create or replace function public.delete_memo(memo uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.memos m where m.id = memo and (m.owner_id = auth.uid() or m.couple_id = private.active_couple()); if not found then raise exception 'not_found'; end if;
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
    'memos', (select coalesce(jsonb_agg(jsonb_build_object('day', (m.saved_at at time zone 'Asia/Seoul')::date, 'body', m.body, 'shared', m.couple_id is not null) order by m.saved_at desc), '[]') from private.memos m where m.owner_id = me or m.couple_id = cid),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', a.on_date, 'title', a.title) order by a.on_date), '[]') from public.anniversaries a where a.couple_id = cid),
    'courses', (select coalesce(jsonb_agg(jsonb_build_object('title', c.title, 'day', coalesce(c.done_on, c.on_date), 'stops', (select coalesce(jsonb_agg(x.name order by s.position), '[]') from public.course_stops s join public.places x on x.id = s.place_id where s.course_id = c.id)) order by c.created_at desc), '[]') from public.courses c where c.owner_id = me));
end $$;
do $$ declare f text; begin
  foreach f in array array['our_memos(int)', 'save_memo(text, boolean, boolean, int, boolean, uuid, int)', 'tick_memo(uuid, int, text, boolean)', 'pin_memo(uuid, boolean)', 'delete_memo(uuid)', 'export_mine()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated; grant execute on function public.%1$s to authenticated', f); end loop;
end $$;
notify pgrst, 'reload schema';
