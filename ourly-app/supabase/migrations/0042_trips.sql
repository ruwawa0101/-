-- 여행 일정과, 상대방 휴대폰 알림이 켜져 있는지 알려주기. 0041을 실행한 뒤 실행한다. 여러 번 실행해도 괜찮다.
do $$ begin if to_regclass('private.homes') is null then raise exception '먼저 두 사람의 집 SQL(41번)을 실행해주세요.'; end if; end $$;
create table if not exists private.trips (
  id uuid primary key default gen_random_uuid(), owner_id uuid references public.profiles (id) on delete cascade, couple_id uuid references public.couples (id) on delete cascade,
  author_id uuid references public.profiles (id) on delete set null, edited_by uuid references public.profiles (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 1 and 40), start_on date not null, end_on date not null, stay text not null default '' check (char_length(stay) <= 100),
  memo_id uuid references private.memos (id) on delete set null, told_at timestamptz, created_at timestamptz not null default now(), saved_at timestamptz not null default now(),
  check (end_on between start_on and start_on + 30), check ((owner_id is null) <> (couple_id is null)));
create index if not exists trips_owner on private.trips (owner_id, start_on); create index if not exists trips_couple on private.trips (couple_id, start_on); create index if not exists trips_memo on private.trips (memo_id);
create index if not exists trips_author on private.trips (author_id); create index if not exists trips_editor on private.trips (edited_by); create index if not exists trips_tell on private.trips (start_on) where told_at is null;
alter table private.trips enable row level security; revoke all on private.trips from public, anon, authenticated;
drop trigger if exists touch on private.trips; create trigger touch after insert or update on private.trips for each statement execute function private.touch();
create or replace function public.our_trips() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'title', t.title, 'start', t.start_on, 'end', t.end_on, 'stay', t.stay, 'mine', t.author_id is not distinct from auth.uid(),
      'memo', (select jsonb_build_object('id', m.id, 'body', m.body) from private.memos m where m.id = t.memo_id and (m.owner_id = auth.uid() or m.couple_id = private.active_couple()))) order by t.start_on, t.created_at), '[]')
    from (select * from private.trips t where (t.owner_id = auth.uid() or t.couple_id = private.active_couple()) order by t.start_on desc limit 200) t);
end $$;
-- pack을 켜면 '○○ 준비물' 체크리스트를 메모장에 함께 만든다.
create or replace function public.save_trip(title text, start_on date, end_on date, stay text default '', pack boolean default false, trip uuid default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare n text := btrim(regexp_replace(coalesce(save_trip.title, ''), '\s+', ' ', 'g')); s text := btrim(regexp_replace(coalesce(save_trip.stay, ''), '\s+', ' ', 'g')); cid uuid := private.active_couple(); old private.trips; rid uuid := trip; mid uuid; kr date := (now() at time zone 'Asia/Seoul')::date;
begin
  if auth.uid() is null then raise exception 'not_signed_in'; end if;
  perform 1 from public.profiles x where x.id = auth.uid() for update; if not found then raise exception 'no_profile'; end if;
  if char_length(n) not between 1 and 40 or char_length(s) > 100 then raise exception 'empty_plan'; end if;
  if (save_trip.end_on between save_trip.start_on and save_trip.start_on + 30 and save_trip.start_on between '2000-01-01' and kr + 1100) is not true then raise exception 'trip_day'; end if;
  if trip is null then
    if (select count(*) from private.trips t where (t.owner_id = auth.uid() or t.couple_id = private.active_couple())) >= 200 then raise exception 'plan_limit'; end if;
    insert into private.trips (owner_id, couple_id, author_id, edited_by, title, start_on, end_on, stay) values (case when cid is null then auth.uid() end, cid, auth.uid(), auth.uid(), n, save_trip.start_on, save_trip.end_on, s) returning id into rid;
  else
    select * into old from private.trips t where t.id = trip and (t.owner_id = auth.uid() or t.couple_id = private.active_couple()) for update;
    if old.id is null then raise exception 'not_found'; end if;
    update private.trips t set title = n, start_on = save_trip.start_on, end_on = save_trip.end_on, stay = s, edited_by = auth.uid(), saved_at = clock_timestamp(), told_at = case when old.start_on = save_trip.start_on then t.told_at end where t.id = trip;
  end if;
  if save_trip.pack and old.memo_id is null then
    mid := public.save_memo('', true, false, 4, cid is not null, null, null, left(n, 36) || ' 준비물'); update private.trips t set memo_id = mid where t.id = rid;
  end if;
  return rid;
end $$;
-- 여행만 지운다. 그 사이의 일정과 준비물 메모는 남는다.
create or replace function public.delete_trip(trip uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from private.trips t where t.id = trip and (t.owner_id = auth.uid() or t.couple_id = private.active_couple()); if not found then raise exception 'not_found'; end if;
end $$;
-- 상대방이 '상대방 소식' 알림을 받을 수 있는지. 혼자면 null
create or replace function public.partner_push() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.push_subs s where s.user_id = m.user_id) and coalesce((select f.us from private.push_prefs f where f.user_id = m.user_id), true)
  from public.couple_members m where m.couple_id = private.active_couple() and m.user_id <> auth.uid() and m.left_at is null limit 1
$$;
create or replace function private.push_group(kind text) returns text language sql immutable set search_path = '' as $$
  select case when kind like 'adm\_%' or kind in ('feedback_ask', 'report_ask', 'place_ask', 'place_report_ask', 'tier_ask', 'space') then 'admin' when kind in ('nudge', 'opened', 'share_soon', 'share_open', 'share_short', 'plan_new', 'plan_edit', 'plan_off', 'trip_new', 'trip_edit', 'partner_post', 'todo_new', 'todo_done', 'bucket_new', 'bucket', 'wait', 'wait_review', 'course_wait', 'rep', 'rejoin') then 'us'
    when kind in ('like', 'comment', 'talk_note', 'talk_reply', 'talk_end', 'reply', 'follow', 'inquiry', 'inquiry_reply', 'course_like', 'course_review', 'won', 'lost') then 'social' when kind in ('days', 'plan', 'plan_done', 'trip_soon') then 'days' else 'news' end
$$;
create or replace function private.send_push() returns int language plpgsql security definer set search_path = '' as $$
declare c private.push_config; n bigint; u record; news jsonb; load jsonb := '[]'; f private.push_prefs;
begin
  begin perform private.tick(); exception when others then raise warning 'tick: %', sqlerrm; end;
  -- 여행 하루 전 아침 9시. 저장하면 아래에서 바로 보낸다.
  update private.trips t set told_at = now() where t.told_at is null and t.start_on = (now() at time zone 'Asia/Seoul')::date + 1 and (now() at time zone 'Asia/Seoul')::time >= '09:00';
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
      union all select case when p.off then 'plan_off' when p.saved_at > p.created_at then 'plan_edit' else 'plan_new' end, p.saved_at, w.nickname, 1, p.id, p.title || ' · ' || to_char(p.day, 'FMMM"월" FMDD"일"') || case when p.at is null then '' else case when p.at < time '12:00' then ' 오전 ' else ' 오후 ' end || to_char(p.at, 'FMHH12:MI') end from private.plans p join public.profiles w on w.id = p.edited_by where p.couple_id = cid and p.edited_by <> me and p.saved_at > lim
      union all select case when s.minutes < 0 then 'plan_done' else 'plan' end, s.at, null, s.minutes, p.id, p.title || case when s.minutes < 0 or p.at is null then '' else ' · ' || case when p.at < time '12:00' then '오전 ' else '오후 ' end || to_char(p.at, 'FMHH12:MI') end from private.plan_sent s join private.plans p on p.id = s.plan_id where not p.off and (p.owner_id = me or p.couple_id = cid) and s.at > lim
      union all select case when t.saved_at > t.created_at then 'trip_edit' else 'trip_new' end, t.saved_at, w.nickname, 1, t.id, t.title || ' · ' || to_char(t.start_on, 'FMMM"월" FMDD"일"') || case when t.end_on > t.start_on then '부터' else '' end from private.trips t join public.profiles w on w.id = t.edited_by where t.couple_id = cid and t.edited_by <> me and t.saved_at > lim
      union all select 'trip_soon', t.told_at, null, 1, t.id, t.title from private.trips t where (t.owner_id = me or t.couple_id = cid) and t.told_at > lim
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
  foreach f in array array['our_trips()', 'save_trip(text, date, date, text, boolean, uuid)', 'delete_trip(uuid)', 'partner_push()', 'alerts()'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated; grant execute on function public.%1$s to authenticated', f); end loop;
  foreach f in array array['push_group(text)', 'send_push()'] loop execute format('revoke execute on function private.%s from public, anon, authenticated', f); end loop;
end $$;
notify pgrst, 'reload schema';
