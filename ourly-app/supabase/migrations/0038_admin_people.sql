-- 운영자: 회원 명단, 커플 명단, 운영자 전용 알림, 저장 공간을 무엇이 쓰는지. 여러 번 실행해도 괜찮다.
do $$ begin if to_regclass('private.talks') is null then raise exception '먼저 32번 SQL까지 실행해주세요.'; end if; end $$;
alter table private.push_prefs add column if not exists admin boolean not null default true;
create index if not exists profiles_joined on public.profiles (created_at desc);
drop trigger if exists touch_admin on public.profiles; create trigger touch_admin after insert on public.profiles for each statement execute function private.touch();
drop trigger if exists touch_admin on public.couples; create trigger touch_admin after update of status on public.couples for each statement execute function private.touch();
drop trigger if exists touch_admin on private.app_errors; create trigger touch_admin after insert on private.app_errors for each statement execute function private.touch();

-- 지금 연결 중인 커플. at은 둘이 모두 들어온 때다.
create or replace function private.linked() returns table (id uuid, at timestamptz, names text, team text, people jsonb) language sql stable security definer set search_path = '' as $$
  select c.id, max(m.joined_at), string_agg(p.nickname, ' ♥ ' order by m.joined_at, p.id), coalesce(c.name, ''), jsonb_agg(jsonb_build_object('id', p.id, 'nickname', p.nickname, 'character_key', p.character_key, 'code', k.code) order by m.joined_at, p.id)
  from public.couples c join public.couple_members m on m.couple_id = c.id and m.left_at is null join public.profiles p on p.id = m.user_id left join private.member_codes k on k.user_id = p.id where c.status = 'active' group by c.id, c.name having count(*) = 2
$$;
-- which: all 모두, us 연결한 회원, solo 혼자 쓰는 회원. 가입한 때와 이름만 나오고 글, 메모, 사귄 날, 이메일은 나오지 않는다.
create or replace function public.admin_people(which text default 'all', q text default '', size int default 50) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare k text := lower(btrim(coalesce(admin_people.q, '')));
begin
  if not private.is_admin() then raise exception 'not_found'; end if;
  return (with a as (select p.id, p.nickname, p.character_key, p.created_at, c.code, l.id cid, l.at, (select x ->> 'nickname' from jsonb_array_elements(l.people) x where x ->> 'id' <> p.id::text) mate from public.profiles p left join private.member_codes c on c.user_id = p.id
      left join (select z.*, (x ->> 'id')::uuid uid from private.linked() z, jsonb_array_elements(z.people) x) l on l.uid = p.id),
    b as (select * from a where (k = '' or strpos(lower(a.nickname), k) > 0 or strpos(lower(coalesce(a.mate, '')), k) > 0 or lower(a.code) = k) and case which when 'us' then a.cid is not null when 'solo' then a.cid is null else true end)
    select jsonb_build_object('all', (select count(*) from a), 'us', (select count(*) from a where a.cid is not null), 'solo', (select count(*) from a where a.cid is null), 'found', (select count(*) from b),
      'today', (select count(*) from a where (a.created_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date),
      'list', coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'nickname', y.nickname, 'character_key', y.character_key, 'code', y.code, 'at', y.created_at, 'mate', y.mate) order by y.created_at desc, y.id) from (select * from b order by b.created_at desc, b.id limit least(greatest(coalesce(size, 50), 1), 1000)) y), '[]')));
end $$;
create or replace function public.admin_couples(q text default '', size int default 50) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare k text := lower(btrim(coalesce(admin_couples.q, '')));
begin
  if not private.is_admin() then raise exception 'not_found'; end if;
  return (with a as (select l.*, c.code from private.linked() l left join private.couple_codes c on c.couple_id = l.id), b as (select * from a where k = '' or strpos(lower(a.names), k) > 0 or strpos(lower(a.team), k) > 0 or lower(a.code) = k)
    select jsonb_build_object('all', (select count(*) from a), 'found', (select count(*) from b), 'list', coalesce((select jsonb_agg(jsonb_build_object('id', y.id, 'at', y.at, 'team', y.team, 'code', y.code, 'people', y.people) order by y.at desc, y.id) from (select * from b order by b.at desc, b.id limit least(greatest(coalesce(size, 50), 1), 1000)) y), '[]')));
end $$;
create or replace function public.admin_space() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin if not private.is_admin() then raise exception 'not_found'; end if;
  return private.space() || jsonb_build_object('places', pg_catalog.pg_total_relation_size('public.places'), 'place_n', (select c.reltuples::bigint from pg_catalog.pg_class c where c.oid = 'public.places'::regclass)); end $$;
create or replace function private.push_group(kind text) returns text language sql immutable set search_path = '' as $$
  select case when kind like 'adm\_%' or kind in ('feedback_ask', 'report_ask', 'place_ask', 'place_report_ask', 'tier_ask', 'space') then 'admin' when kind in ('nudge', 'opened', 'share_soon', 'share_open', 'share_short', 'plan_new', 'plan_edit', 'plan_off', 'partner_post', 'todo_new', 'todo_done', 'bucket_new', 'bucket', 'wait', 'wait_review', 'course_wait', 'rep', 'rejoin') then 'us'
    when kind in ('like', 'comment', 'talk_note', 'talk_reply', 'talk_end', 'reply', 'follow', 'inquiry', 'inquiry_reply', 'course_like', 'course_review', 'won', 'lost') then 'social' when kind in ('days', 'plan', 'plan_done') then 'days' else 'news' end
$$;
create or replace function private.send_push() returns int language plpgsql security definer set search_path = '' as $$
declare c private.push_config; n bigint; u record; news jsonb; load jsonb := '[]'; f private.push_prefs;
begin
  begin perform private.tick(); exception when others then raise warning 'tick: %', sqlerrm; end;
  select * into c from private.push_config for update skip locked;
  if c.site is null then return 0; end if;
  select s.last_value into n from private.push_seq s;
  -- 저장이 끝나기 직전에 돌았을 수도 있어서 한 번 더 확인한 뒤에 쉰다.
  if n = c.seen and n = c.seen_before then return 0; end if;
  update private.push_config set seen_before = c.seen, seen = n where one;
  for u in select s.user_id, min(s.pushed_at) since from private.push_subs s group by 1 loop
    perform set_config('request.jwt.claim.sub', u.user_id::text, true);
    select * into f from private.push_prefs p where p.user_id = u.user_id;
    select jsonb_agg(x order by x ->> 'at') into news from jsonb_array_elements(public.alerts() -> 'list') x where (x ->> 'at')::timestamptz > u.since;
    if news is not null then
      update private.push_subs s set pushed_at = (news -> -1 ->> 'at')::timestamptz where s.user_id = u.user_id;
      select jsonb_agg(x) into news from jsonb_array_elements(news) x where case private.push_group(x ->> 'kind') when 'us' then coalesce(f.us, true) when 'social' then coalesce(f.social, true) when 'days' then coalesce(f.days, true) when 'admin' then coalesce(f.admin, true) else coalesce(f.news, true) end;
      if news is not null then load := load || jsonb_build_array(jsonb_build_object('subs', private.subs_of(u.user_id), 'quiet', coalesce(f.quiet, false), 'list', news)); end if;
    end if;
  end loop;
  perform set_config('request.jwt.claim.sub', '', true);
  if load <> '[]' then perform private.post_batch(load); end if;
  return jsonb_array_length(load);
end $$;
create or replace function public.my_push() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return jsonb_build_object('key', (select c.public_key from private.push_config c), 'ready', to_regnamespace('net') is not null, 'prefs', coalesce((select to_jsonb(p) - 'user_id' from private.push_prefs p where p.user_id = auth.uid()), '{"us": true, "social": true, "days": true, "news": true, "admin": true, "quiet": false, "days_at": [7, 1, 0]}'));
end $$;
create or replace function public.set_push(name text, on_ boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  if name not in ('us', 'social', 'days', 'news', 'quiet', 'admin') then raise exception 'not_found'; end if;
  insert into private.push_prefs (user_id) values (auth.uid()) on conflict do nothing;
  execute format('update private.push_prefs set %I = $1 where user_id = $2', name) using coalesce(on_, true), auth.uid();
end $$;
create or replace function public.alerts() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := auth.uid(); mt text := private.team_of(auth.uid()); cid uuid := private.active_couple(); seen timestamptz; lim timestamptz := now() - interval '30 days';
begin
  if me is null then raise exception 'not_signed_in'; end if;
  select p.alerts_at into seen from public.profiles p where p.id = me;
  return (with a as (
      select 'like' kind, max(l.created_at) at, (array_agg(p.nickname order by l.created_at desc))[1] who, count(*)::int n, l.post_id ref, null::text title from public.post_likes l join public.posts f on f.id = l.post_id join public.profiles p on p.id = l.user_id
        where f.author_id = me and l.user_id <> me and l.created_at > lim and not private.apart(l.user_id) group by l.post_id
      union all select 'talk_end', t.closed_at, null, (select count(*)::int from private.talk_votes v where v.talk_id = t.id), t.id, t.title from private.talks t where t.author_id = me and t.closed_at > lim and not t.hidden
      union all (select distinct on (c.talk_id) 'talk_note', c.created_at, private.talk_name(c), (count(*) over (partition by c.talk_id))::int, c.talk_id, t.title from private.talk_notes c join private.talks t on t.id = c.talk_id where t.author_id = me and c.author_id <> me and c.created_at > lim and private.can_see_talk_note(c) order by c.talk_id, c.created_at desc)
      union all select 'talk_reply', c.created_at, private.talk_name(c), 1, c.talk_id, left(c.body, 40) from private.talk_notes c join private.talk_notes o on o.id = c.reply_to join private.talks t on t.id = c.talk_id where o.author_id = me and c.author_id <> me and t.author_id <> me and c.created_at > lim and private.can_see_talk_note(c) and private.can_see_talk(t)
      union all select 'comment', c.created_at, p.nickname, 1, c.post_id, left(c.body, 40) from public.comments c join public.posts f on f.id = c.post_id join public.profiles p on p.id = c.author_id
        where f.author_id = me and c.author_id <> me and c.created_at > lim and private.can_see_comment(c) and not exists (select 1 from public.comments o where o.id = c.reply_to and o.author_id = me)
      union all select 'reply', c.created_at, p.nickname, 1, c.post_id, left(c.body, 40) from public.comments c join public.comments o on o.id = c.reply_to join public.profiles p on p.id = c.author_id where o.author_id = me and c.author_id <> me and c.created_at > lim and private.can_see_comment(c)
      union all select case when p.off then 'plan_off' when p.saved_at > p.created_at then 'plan_edit' else 'plan_new' end, p.saved_at, w.nickname, 1, p.id, p.title || ' · ' || to_char(p.day, 'FMMM"월" FMDD"일"') from private.plans p join public.profiles w on w.id = p.edited_by where p.couple_id = cid and p.edited_by <> me and p.saved_at > lim
      union all select case when s.minutes < 0 then 'plan_done' else 'plan' end, s.at, null, s.minutes, p.id, p.title || case when s.minutes < 0 or p.at is null then '' else ' · ' || case when p.at < time '12:00' then '오전 ' else '오후 ' end || to_char(p.at, 'FMHH12:MI') end from private.plan_sent s join private.plans p on p.id = s.plan_id where not p.off and (p.owner_id = me or p.couple_id = cid) and s.at > lim
      union all select 'share_soon', h.told_at, null, 1, null, to_char(h.day, 'YYYY-MM-DD') || h.title from private.day_shares h where h.state = 'wait' and h.told_at > lim and (h.owner_id = me or h.couple_id = cid)
      union all select 'share_short', h.opened_at, null, 1, null, to_char(h.day, 'YYYY-MM-DD') || h.title from private.day_shares h where h.state = 'short' and h.opened_at > lim and (h.owner_id = me or h.couple_id = cid)
      union all select 'share_open', h.opened_at, null, 1, c.id, c.title from private.day_shares h join public.courses c on c.id = h.course_id and c.is_public and not c.waiting where h.opened_at > lim and (h.owner_id = me or h.couple_id = cid)
      union all select 'opened', f.opened_at, null, 1, f.id, left(f.body, 40) from public.posts f where f.opened_at > lim and f.is_public and not f.waiting and (f.author_id = me or private.is_partner(f.author_id))
      union all select 'nudge', g.at, p.nickname, 1, g.item, q.title from private.nudges g join public.profiles p on p.id = g.from_id cross join lateral (select coalesce((select t.title from public.bucket_todos t where t.id = g.item), (select b.title from public.bucket_titles b where b.place_id = g.item and b.couple_id = cid), (select x.name from public.places x where x.id = g.item)) title) q where g.couple_id = cid and g.from_id <> me and g.at > lim and q.title is not null
      union all select 'space', date_trunc('week', now()), null, z.pct, null, null from (select case when private.is_admin() then private.space_pct() end pct) z where z.pct >= 80
      -- 운영자에게만: 새 회원, 새로 연결한 커플, 처음 생긴 오류. 하루치를 한 줄로 묶는다.
      union all select 'adm_join', max(p.created_at), (array_agg(p.nickname order by p.created_at desc))[1], count(*)::int, null, null from public.profiles p where private.is_admin() and p.id <> me and p.created_at > lim group by (p.created_at at time zone 'Asia/Seoul')::date
      union all select 'adm_couple', max(z.at), (array_agg(z.names order by z.at desc))[1], count(*)::int, null, null from private.linked() z where private.is_admin() and z.at > lim group by (z.at at time zone 'Asia/Seoul')::date
      union all select 'adm_error', max(e.first_at), null, count(*)::int, null, (array_agg(left(e.message, 40) order by e.first_at desc))[1] from private.app_errors e where private.is_admin() and e.first_at > lim group by (e.first_at at time zone 'Asia/Seoul')::date
      union all select 'rejoin', r.created_at, p.nickname, 1, null, null from public.rejoins r join public.couple_members m on m.couple_id = r.couple_id and m.user_id = me join public.profiles p on p.id = r.requested_by where r.requested_by <> me and not r.refused
      union all select 'follow', f.created_at, p.nickname, 1, p.id, case when exists (select 1 from public.follows b where b.user_id = me and b.target_id = any (private.team_ids(p.id))) then 'on' end from public.follows f join public.profiles p on p.id = f.user_id where f.target_id = any (private.team_ids(me)) and f.created_at > lim and not private.apart(p.id)
      union all select case when f.waiting then 'wait' else 'partner_post' end, f.created_at, p.nickname, 1, f.id, left(f.body, 40) from public.posts f join public.profiles p on p.id = f.author_id where private.is_partner(f.author_id) and f.author_id <> me and f.created_at > lim and (f.waiting or f.opened_at is null)
      union all select 'wait_review', r.created_at, p.nickname, 1, r.place_id, x.name from public.reviews r join public.profiles p on p.id = r.author_id join public.places x on x.id = r.place_id where private.is_partner(r.author_id) and r.author_id <> me and r.waiting
      union all select 'bucket', b.created_at, p.nickname, 1, b.place_id, x.name from public.bucket_notes b join public.profiles p on p.id = b.author_id join public.places x on x.id = b.place_id where b.couple_id = cid and b.author_id <> me and b.created_at > lim
      union all select 'todo_done', k.at, p.nickname, 1, t.id, t.title from public.bucket_todo_checks k join public.bucket_todos t on t.id = k.todo_id join public.profiles p on p.id = k.user_id where t.couple_id = cid and k.user_id <> me and k.at > lim
      union all select 'todo_new', t.created_at, p.nickname, 1, t.id, t.title from public.bucket_todos t join public.profiles p on p.id = t.author_id where t.couple_id = cid and t.author_id <> me and t.created_at > lim
      union all select 'bucket_new', n.at, p.nickname, 1, n.place_id, x.name from public.bucket_adds n join public.profiles p on p.id = n.user_id join public.places x on x.id = n.place_id where n.couple_id = cid and n.user_id <> me and n.at > lim
      union all select 'course_like', max(l.created_at), (array_agg(p.nickname order by l.created_at desc))[1], count(*)::int, c.id, c.title from public.course_likes l join public.courses c on c.id = l.course_id join public.profiles p on p.id = l.user_id where private.is_ours(c.owner_id) and not private.is_ours(l.user_id) and l.created_at > lim and not private.apart(l.user_id) group by c.id
      union all select 'course_review', r.created_at, p.nickname, 1, c.id, c.title from public.course_reviews r join public.courses c on c.id = r.course_id join public.profiles p on p.id = r.author_id where private.is_ours(c.owner_id) and not private.is_ours(r.author_id) and r.created_at > lim and not r.hidden and not private.apart(r.author_id)
      union all select 'course_wait', c.shared_at, p.nickname, 1, c.id, c.title from public.courses c join public.profiles p on p.id = c.shared_by where c.waiting and c.shared_by <> me and private.is_ours(c.owner_id)
      union all select 'notice', n.created_at, null, 1, n.id, n.title from public.notices n where n.created_at > lim
      union all select 'feedback', f.answered_at, null, 1, f.id, left(f.answer, 40) from public.feedback f where f.user_id = me and f.answered_at > lim
      union all select 'feedback_ask', f.created_at, p.nickname, 1, f.id, left(f.body, 40) from public.feedback f join public.profiles p on p.id = f.user_id where private.is_admin() and f.status = 'wait'
      union all select 'tier', t.at, null, t.tier, null, null from private.tiers t where t.user_id = any (private.us_of(me)) and t.at > lim
      union all select 'tier_no', r.answered_at, null, 1, null, r.answer from public.tier_requests r where r.user_id = me and r.status = 'no' and r.answered_at > lim
      union all select 'pass', t.at, null, 1, null, to_char(t.until at time zone 'Asia/Seoul', 'YYYY-MM-DD') from private.passes t where t.user_id = any (private.us_of(me)) and t.until > now() and t.at > lim
      union all select 'tier_ask', r.created_at, p.nickname, 1, null, null from public.tier_requests r join public.profiles p on p.id = r.user_id where private.is_admin() and r.status = 'wait'
      union all select 'stopped', s.at, null, 1, null, s.reason from private.suspensions s where s.user_id = me and s.until > now()
      union all select 'report_ask', max(r.created_at), null, count(*)::int, null, null from public.content_reports r where private.is_admin() and r.done_at is null having count(*) > 0
      union all select 'place_report_ask', max(r.created_at), null, count(*)::int, null, null from public.place_reports r where private.is_admin() and r.done_at is null having count(*) > 0
      union all select 'inquiry', i.created_at, p.nickname, 1, me, left(i.body, 40) from public.inquiries i join public.profiles p on p.id = i.sender_id where i.couple_id = cid and i.created_at > lim and private.sees_inquiry(i)
      union all select 'inquiry_reply', i.replied_at, coalesce(private.team_look(m.user_id) ->> 'name', p.nickname), 1, m.user_id, left(i.reply, 40) from public.inquiries i
        cross join lateral (select o.user_id from public.couple_members o where o.couple_id = i.couple_id and o.left_at is null order by o.user_id limit 1) m join public.profiles p on p.id = m.user_id where i.sender_id = me and i.replied_at > lim and private.team_look(m.user_id) is not null
      union all select case when q.status = 'done' then 'place_ok' else 'place_no' end, q.answered_at, null, 1, q.place_id, q.name from public.place_requests q where q.user_id = me and q.status <> 'wait' and q.answered_at > lim
      union all select 'place_ask', q.created_at, p.nickname, 1, q.id, q.name from public.place_requests q join public.profiles p on p.id = q.user_id where private.is_admin() and q.status = 'wait'
      union all select 'rep', q.created_at, p.nickname, 1, null, null from public.rep_requests q join public.profiles p on p.id = q.requested_by where q.couple_id = cid and q.requested_by <> me
      union all select case when g.team = mt then 'won' else 'lost' end, g.at, null, 1, null, g.region from public.territory_log g where g.at > lim and (g.team = mt or g.before_team = mt))
    select jsonb_build_object('fresh', (select count(*) from a where a.at > seen), 'list', coalesce((select jsonb_agg(jsonb_build_object('kind', q.kind, 'at', q.at, 'who', q.who, 'n', q.n, 'ref', q.ref, 'title', q.title, 'fresh', q.at > seen) order by q.at desc) from (select * from a order by a.at desc limit 50) q), '[]')));
end $$;

do $$ declare f text; begin
  foreach f in array array['admin_people(text, text, int)', 'admin_couples(text, int)', 'admin_space()', 'my_push()', 'set_push(text, boolean)', 'alerts()'] loop execute format('revoke execute on function public.%s from public, anon, authenticated; grant execute on function public.%1$s to authenticated', f); end loop;
  foreach f in array array['linked()', 'push_group(text)', 'send_push()'] loop execute format('revoke execute on function private.%s from public, anon, authenticated', f); end loop;
end $$;
notify pgrst, 'reload schema';
