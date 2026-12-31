// 데이터베이스 규칙 시험: npm run test:db
import { PGlite } from '@electric-sql/pglite'
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'
import { readFileSync } from 'node:fs'
import { test, before } from 'node:test'
import assert from 'node:assert/strict'

const U = Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((k, i) => [k, `00000000-0000-4000-8000-00000000000${i + 1}`]))
let db
const as = (k, sql, p = []) => db.transaction(async tx => {
  await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [k ? U[k] : ''])
  await tx.exec(`set local role ${k ? 'authenticated' : 'anon'}`)
  return (await tx.query(sql, p)).rows
})
const sys = async (sql, p = []) => (await db.query(sql, p)).rows
const fails = (p, re) => assert.rejects(p, e => re.test(e.message) || assert.fail(e.message))
const val = r => Object.values(r[0])[0]
const AT = { lat: 37.5446, lng: 127.0559 }
const reg = (k, name, o = {}) => as(k, 'select register_place($1, $2, $3, $4, $5, $6, $7, $8)',
  [name, o.category ?? '카페', o.lat ?? AT.lat, o.lng ?? AT.lng, o.link ?? '', o.starts ?? null, o.ends ?? null, o.different ?? false]).then(val)
const visit = (k, id, d = '2026-01-02') => as(k, 'insert into visits (place_id, visited_on) values ($1, $2) on conflict (user_id, place_id) do update set visited_on = excluded.visited_on', [id, d])
const near = (k, kind = '', every = true) => as(k, 'select * from places_in(37.5, 127.0, 37.6, 127.1, $1, $2)', [kind, every])

before(async () => {
  db = new PGlite({ extensions: { pg_trgm } })
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create schema storage;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, metadata jsonb); alter table storage.objects enable row level security;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public, storage to anon, authenticated; grant all on storage.objects to authenticated; grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;`)
  for (const f of ['0001_core', '0002_categories', '0003_places', '0004_courses', '0005_bucket', '0006_bucket_categories', '0007_map_pins', '0008_feed_reviews', '0009_territory_social', '0010_profile_look', '0011_place_tools', '0012_agreements', '0013_our_page', '0014_rank_page', '0015_our_map', '0016_inquiries', '0017_place_requests', '0018_town_map', '0019_place_kinds', '0020_our_days', '0021_bucket_todos','0022_admin_tools','0023_share_courses','0024_grades','0025_push_and_more','0026_follow_back','0027_small_photos','0028_more','0029_eight_more','0030_sian_rest', '0031_plans', '0032_fast_similar', '0033_talks', '0034_more_themes', '0035_memos', '0036_memo_title', '0037_private', '0038_admin_people','0039_no_checkin','0040_plan_photos','0041_two_homes','0042_trips','0043_all_likes'])
    await db.exec(readFileSync(new URL(`../supabase/migrations/${f}.sql`, import.meta.url), 'utf8'))
  for (const k in U) {
    await sys('insert into auth.users values ($1)', [U[k]])
    await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], '사람' + k])
  }
})

let couple, token
test('커플 만들기와 초대', async () => {
  couple = val(await as('a', 'select create_couple()'))
  assert.equal(val(await as('a', 'select create_couple()')), couple)
  const old = val(await as('a', 'select create_invite()'))
  token = val(await as('a', 'select create_invite()'))
  assert.equal(token.length, 64)
  assert.equal((await as('b', 'select * from preview_invite($1)', [old])).length, 0)
  assert.equal((await as('b', 'select * from preview_invite($1)', [token]))[0].nickname, '사람a')
  await fails(as('a', 'select accept_invite($1)', [token]), /own_invite/)
  await fails(as(null, 'select accept_invite($1)', [token]), /permission denied/)
  await fails(as('b', 'select * from couple_invites'), /permission denied/)
})

let mine
test('연결하지 않아도 장소를 저장하고 방문일을 적는다', async () => {
  mine = await reg('e', '혼자 찾은 카페')
  await visit('e', mine)
  const r = await as('e', 'select * from our_places()')
  assert.deepEqual([r.length, r[0].name, r[0].saved, r[0].is_public], [1, '혼자 찾은 카페', true, false])
  assert.equal((await near('a')).length, 0)
  assert.equal((await as('a', 'select * from saves')).length + (await as('a', 'select * from visits')).length, 0)
  await fails(as('a', 'insert into saves (place_id) values ($1)', [mine]), /row-level security/)
  await fails(visit('a', mine), /row-level security/)
  await fails(as(null, 'select * from our_places()'), /permission denied/)
})

let solo
test('수락하면 연결되고, 서로의 장소가 함께 보인다', async () => {
  const c0 = val(await as('b', 'select create_couple()'))
  solo = await reg('b', '혼자 담은 곳')
  await as('b', "update couples set since = '2025-11-06' where id = $1", [c0])
  assert.equal(val(await as('b', 'select accept_invite($1)', [token])), couple)
  const c = (await as('a', 'select status, rep_id, since::text from couples'))[0]
  assert.deepEqual([c.status, c.rep_id, c.since], ['active', U.a, '2025-11-06'])
  assert.deepEqual((await as('a', 'select * from our_places()')).map(p => p.id), [solo])
  assert.equal((await as('a', 'select * from profiles')).length, 2)
  await fails(as('c', 'select accept_invite($1)', [token]), /invalid_invite/)
  await fails(as('a', 'select create_invite()'), /already_connected/)
})

test('남의 기록은 보거나 고칠 수 없다', async () => {
  await as('a', "insert into anniversaries (couple_id, title, on_date) values ($1, '첫 여행', '2026-01-01')", [couple])
  for (const t of ['couples', 'couple_members', 'saves', 'visits', 'bucket_notes', 'anniversaries', 'publish_requests'])
    assert.equal((await as('c', `select * from ${t}`)).length, 0, t)
  assert.equal((await as('c', 'select id from places')).length, 0)
  assert.equal((await as('c', 'select * from profiles')).length, 1)
  await as('a', 'delete from saves')
  assert.equal((await sys('select * from saves where place_id = $1', [solo])).length, 1)
  await fails(as(null, 'select id from places'), /permission denied/)
})

test('규칙을 건너뛰어 직접 바꿀 수 없다', async () => {
  await fails(as('b', 'update couples set rep_id = $1', [U.b]), /permission denied/)
  await fails(as('b', "update couples set status = 'waiting'"), /permission denied/)
  await fails(as('b', 'insert into couple_members (couple_id, user_id) values ($1, $2)', [couple, U.c]), /permission denied/)
  await fails(as('b', 'update places set is_public = true'), /permission denied/)
  await fails(as('b', "insert into places (name, category, lat, lng, is_public) values ('x','카페',37,127,true)"), /permission denied/)
  await fails(as('b', 'select created_by from places'), /permission denied/)
  await fails(as('b', 'insert into saves (user_id, place_id) values ($1, $2)', [U.a, solo]), /permission denied/)
  await fails(as('b', 'select private.end_couple($1)', [couple]), /permission denied/)
  await fails(as('b', 'select private.merge_places($1, $1)', [solo]), /permission denied/)
  await fails(as('b', "select close_missing(current_date, array['서울'])"), /permission denied/)
  await fails(as('b', 'select * from place_reports'), /permission denied/)
  await fails(as('b', 'update profiles set id = $1', [U.c]), /permission denied/)
})

let place
test('공개: 다녀온 뒤에만, 서브는 대표자 승인 뒤에', async () => {
  place = await reg('b', '둥근 식탁', { category: '음식' })
  await visit('b', place)
  assert.equal(val(await as('b', 'select publish_place($1)', [place])), 'waiting')
  assert.equal((await near('c')).length, 0)
  const [{ id }] = await as('b', 'select id from publish_requests')
  await fails(as('b', 'select answer_publish($1, true)', [id]), /rep_only/)
  await fails(as('c', 'select answer_publish($1, true)', [id]), /no_couple/)
  await as('a', 'select answer_publish($1, true)', [id])
  const seen = await near('c')
  assert.deepEqual([seen.length, seen[0].saved, seen[0].visited_on], [1, false, null])
  assert.equal((await near('c', '카페')).length, 0)
  await fails(as('e', 'select publish_place($1)', [mine]), /no_couple/)
})

test('중복 등록 막기', async () => {
  await fails(reg('c', '둥근  식탁!'), /similar/)
  await fails(reg('c', '둥근 식닥'), /similar/)
  const s = await as('c', 'select * from similar_places($1, $2, $3)', ['둥근식탁 성수점', AT.lat + 0.0005, AT.lng])
  assert.deepEqual([s.length, s[0].id, s[0].same_link], [1, place, false])
  assert.ok(s[0].meters > 50 && s[0].meters < 60)
  assert.ok(await reg('c', '둥근 식탁', { lat: 35.15, lng: 129.12 }), '멀리 있는 지점은 등록된다')
  assert.ok(await reg('c', '둥근 식탁 2층', { different: true }))
  const link = 'https://naver.me/AbC123'
  await reg('b', '링크 카페', { lat: 37.51, link })
  assert.ok(await reg('c', '딴 이름', { lat: 37.52, link }), '남의 비공개 장소와 겹쳐도 알리지 않는다')
  await fails(reg('a', '우리 중복', { lat: 37.53, link, different: true }), /same_link/)
  await fails(reg('c', '나쁜 링크', { lat: 37.56, link: 'https://evil.com/naver.me/' }), /check constraint/)
  await fails(reg('c', '옛 종류', { lat: 37.57, category: '맛집' }), /bad_kind/)
})

test('공공데이터: 지도, 검색, 폐업 처리', async () => {
  const row = (i, name, lat) => sys("insert into places (source, source_id, name, category, address, sido, lat, lng, is_public, seen_on) values ('open', $1, $2, '카페', '서울 어딘가', '서울', $3, 127.05, true, '2026-09-30') returning id", ['S' + i, name, lat]).then(val)
  const x = await row(1, '서울숲 커피', 37.544), y = await row(2, '커피나무', 37.545)
  assert.deepEqual((await as('e', "select name from search_places('커피')")).map(r => r.name), ['커피나무'])
  assert.deepEqual((await as('e', "select name from search_places('숲 커피')")).map(r => r.name), ['서울숲 커피'])
  assert.equal((await as('e', "select * from search_places('%%_')")).length, 0)
  await as('e', 'insert into saves (place_id) values ($1)', [x])
  await sys("update places set seen_on = '2026-12-31' where id = $1", [y])
  assert.equal(val(await sys("select close_missing('2026-12-31', array['부산'])")), 0)
  assert.equal(val(await sys("select close_missing('2026-12-31', array['서울'])")), 1)
  assert.ok(!(await near('e')).some(r => r.id === x))
  assert.equal((await as('e', 'select * from our_places()')).find(r => r.id === x)?.closed, true, '저장한 곳은 폐업해도 내 목록에 남는다')
  await sys('select private.merge_places($1, $2)', [x, y])
  await sys("update places set status = 'open', seen_on = '2027-03-31' where id = $1", [x])
  assert.equal(val(await sys('select status from places where id = $1', [x])), 'hidden', '합친 장소는 되살아나지 않는다')
})

test('장소 합치기: 저장과 방문일이 옮겨진다', async () => {
  const from = val(await sys("select id from places where name = '둥근 식탁 2층'"))
  await visit('c', from, '2025-12-24')
  await visit('c', place, '2026-02-01')
  await as('c', "insert into place_reports (place_id, kind, same_as) values ($1, 'duplicate', $2)", [from, place])
  await fails(as('c', "insert into place_reports (place_id, kind) values ($1, 'duplicate')", [from]), /check constraint/)
  await sys('select private.merge_places($1, $2)', [from, place])
  const r = await as('c', 'select id, saved, visited_on::text d from our_places()')
  assert.deepEqual(r.filter(p => [from, place].includes(p.id)), [{ id: place, saved: true, d: '2025-12-24' }])
  assert.ok((await sys('select done_at from place_reports'))[0].done_at)
})

test('끝난 팝업은 지도에서 빠지고 내 목록에는 남는다', async () => {
  const p = await reg('a', '지난 팝업', { lat: 37.55, category: '팝업', starts: '2025-01-01', ends: '2025-01-10' })
  assert.ok(!(await near('a')).some(r => r.id === p))
  assert.ok((await as('a', 'select id from our_places()')).some(r => r.id === p))
})

const course = (k, title, places, o = {}) => as(k, 'select save_course($1, $2, $3, $4, $5)', [title, places, o.date ?? null, o.id ?? null, o.seen ?? null]).then(val)
const courses = k => as(k, 'select id, title, on_date::text, done_on::text, version, mine, stops from our_courses()')
let trip, secret
test('코스: 둘이 함께 짜고, 남은 볼 수 없다', async () => {
  secret = await reg('b', '하늘의 비밀 장소', { lat: 37.5461 })
  trip = await course('a', ' 토요일 산책 ', [place, solo, secret], { date: '2026-12-26' })
  const [c] = await courses('b')
  assert.deepEqual([c.title, c.on_date, c.mine, c.version, c.stops.map(s => s.id)], ['토요일 산책', '2026-12-26', false, 1, [place, solo, secret]])
  assert.equal((await courses('c')).length + (await as('c', 'select * from courses')).length + (await as('c', 'select * from course_stops')).length, 0)
  await course('b', '토요일 산책', [secret, place, solo], { id: trip, seen: 1 })
  await fails(course('a', '늦은 수정', [place], { id: trip, seen: 1 }), /changed/)
  assert.deepEqual((await courses('a'))[0].stops.map(s => s.id), [secret, place, solo])
  await fails(course('c', '훔치기', [place], { id: trip, seen: 2 }), /not_found/)
  await fails(course('c', '남의 비밀', [place, secret]), /not_found/)
  await fails(course('a', '두 번', [place, place]), /same_place/)
  await fails(course('a', '빈 코스', []), /bad_count/)
  await fails(course('a', '  ', [place]), /check constraint/)
  await fails(as('a', "insert into courses (owner_id, title) values ($1, 'x')", [U.b]), /permission denied/)
  await fails(as('a', 'insert into course_stops (course_id, place_id, position) values ($1, $2, 9)', [trip, mine]), /permission denied/)
  await as('b', 'delete from courses')
  assert.equal((await courses('a')).length, 1, '지우기는 만든 사람만 한다')
})

test('다녀온 코스는 내 방문일을 채우고, 적어둔 날은 지킨다', async () => {
  await visit('b', solo, '2026-01-05')
  await fails(as('b', "select finish_course($1, '2999-01-01')", [trip]), /bad_day/)
  await fails(as('c', "select finish_course($1, '2026-02-01')", [trip]), /not_found/)
  await as('b', "select finish_course($1, '2026-02-01')", [trip])
  const v = Object.fromEntries((await as('b', 'select place_id, visited_on::text d from visits where user_id = $1', [U.b])).map(r => [r.place_id, r.d]))
  assert.deepEqual([v[secret], v[solo], v[place]], ['2026-02-01', '2026-01-05', '2026-01-02'])
  assert.equal((await as('a', 'select * from visits where user_id = $1', [U.a])).length, 0)
  await as('a', 'select finish_course($1)', [trip])
  assert.deepEqual([(await courses('a'))[0].done_on, (await courses('a'))[0].version], [null, 4])
})

test('약관: 필수 동의와 만 14세 확인, 위치는 따로 고른다', async () => {
  const agree = (k, o = {}) => as(k, 'select agree($1, $2, $3, $4, $5, $6, $7)', [o.way ?? 'duo', '2026-12-29', o.age ?? true, o.terms ?? true, o.privacy ?? true, o.location ?? false, o.marketing ?? false])
  await fails(agree('a', { age: false }), /too_young/); await fails(agree('a', { privacy: false }), /need_agree/); await fails(agree('a', { way: 'x' }), /check constraint/)
  await fails(as('a', "select set_consent('location', true)"), /need_agree/)
  await agree('a'); assert.equal((await as('a', 'select * from agreements'))[0].location_at, null)
  for (const k of ['a', 'b', 'c', 'd', 'e']) await agree(k, { location: true, way: 'solo' })
  assert.equal((await as('a', 'select * from agreements')).length, 1, '내 것만 보인다')
  await as('c', "select set_consent('location', false)"); assert.equal((await as('c', 'select * from agreements'))[0].location_at, null); await as('c', "select set_consent('location', true)")
  await fails(as('a', "update agreements set way = 'duo'"), /permission denied/)
})

test('방문 인증은 없앴다: 위치를 받는 함수가 없고, 점수를 직접 넣지 못한다', async () => {
  assert.equal(+val(await sys("select count(*) from pg_proc where proname in ('check_in', 'check_in_here', 'set_post_points')")), 0)
  await fails(as('a', 'insert into checkins (user_id, place_id) values ($1, $2)', [U.a, place]), /permission denied/)
  await fails(as('a', 'delete from checkins'), /permission denied/)
  await sys("insert into visits (user_id, place_id, visited_on) values ($1, $2, (now() at time zone 'Asia/Seoul')::date) on conflict do nothing", [U.a, place])
  await sys('insert into checkins (user_id, place_id) values ($1, $2)', [U.a, place]) // 예전에 인증한 기록
})

test('장소를 합치면 코스와 인증도 옮겨진다', async () => {
  const x = await reg('a', '중복 하나', { lat: 37.571 }), y = await reg('a', '진짜 하나', { lat: 37.572 }), z = await reg('a', '다른 곳', { lat: 37.573 })
  const c1 = await course('a', '하나만', [z, x]), c2 = await course('a', '둘 다', [x, y])
  await sys('insert into checkins (user_id, place_id, day) values ($1, $2, $3)', [U.a, x, '2026-01-01'])
  await sys('select private.merge_places($1, $2)', [x, y])
  const all = Object.fromEntries((await courses('a')).map(c => [c.id, c.stops.map(s => s.id)]))
  assert.deepEqual([all[c1], all[c2]], [[z, y], [y]])
  assert.equal((await sys('select * from checkins where place_id = $1', [y])).length, 1)
  await as('a', 'delete from courses where id = any ($1)', [[c1, c2]])
})

const notes = (k, id) => as(k, 'select bucket_notes_of($1)', [id]).then(val)
const note = (k, id, day, body = '좋았다', edit = null) => as(k, 'select save_bucket_note($1, $2, $3, $4)', [id, day, body, edit]).then(val)
test('버킷: 둘 다 남기면 채워지고, 한 사람이 한 장소에 하나만 쓴다', async () => {
  const n1 = await note('a', solo, '2026-01-10', ' 창가 자리 ')
  await fails(note('a', solo, '2026-01-10'), /already_noted/)
  await fails(note('a', solo, '2026-03-01'), /already_noted/)
  await fails(note('b', solo, '2999-01-01'), /bad_day/)
  await fails(note('b', solo, null), /bad_day/)
  await fails(note('b', solo, '2026-01-11', '  '), /check constraint/)
  await fails(note('b', solo, '2026-01-11', '가'.repeat(301)), /check constraint/)
  await note('b', solo, '2026-01-10', '또 오자')
  assert.equal(await note('a', solo, '2026-01-09', '창가가 최고', n1), n1)
  assert.deepEqual((await notes('b', solo)).map(n => [n.mine, n.personal, n.visited_on, n.body]), [[false, false, '2026-01-09', '창가가 최고'], [true, false, '2026-01-10', '또 오자']])
  await fails(note('b', solo, '2026-02-05', '남의 글', n1), /not_found/)
  assert.equal((await as('b', 'delete from bucket_notes where id = $1 returning id', [n1])).length, 0)
  await fails(as('a', "update bucket_notes set body = 'x'"), /permission denied/)
  await fails(as('a', 'insert into bucket_notes (place_id, author_id, owner_id, visited_on, body) values ($1, $2, $2, $3, $4)', [solo, U.b, '2026-01-01', 'x']), /permission denied/)
  assert.equal((await notes('c', solo)).length + (await as('c', 'select * from our_bucket()')).filter(r => r.place.id === solo || r.notes.length).length + (await as('c', 'select * from bucket_notes')).length, 0)
  await fails(note('c', solo, '2026-01-01'), /not_found/)
  const row = (await as('b', 'select * from our_bucket()')).find(r => r.place.id === solo)
  assert.equal(row.notes.length, 2)
  await fails(as(null, 'select * from our_bucket()'), /permission denied/)
})

test('버킷: 혼자 쓴 후기는 내가 바꾸기 전까지 상대방에게 보이지 않는다', async () => {
  await sys("insert into bucket_notes (place_id, author_id, owner_id, visited_on, body) values ($1, $2, $2, '2025-05-05', '혼자 간 날')", [place, U.a])
  assert.equal((await notes('b', place)).length + (await as('b', 'select * from bucket_notes where place_id = $1', [place])).length, 0)
  const [mineOnly] = await notes('a', place)
  assert.equal(mineOnly.personal, true)
  await fails(note('a', place, '2026-05-05'), /already_noted/)
  await fails(as('b', 'select share_bucket_note($1)', [mineOnly.id]), /not_found/)
  await as('a', 'select share_bucket_note($1)', [mineOnly.id])
  assert.equal((await notes('b', place))[0].body, '혼자 간 날')
  await as('a', 'delete from bucket_notes where id = $1', [mineOnly.id])
  assert.equal((await notes('b', place)).length, 0)
  const own = await note('e', mine, '2026-01-02', '나만 보는 글')
  assert.deepEqual((await notes('e', mine)).map(n => [n.id, n.personal]), [[own, true]])
  await fails(as('e', 'select share_bucket_note($1)', [own]), /not_connected/)
})

test('지도: 기본은 회원이 공개한 곳과 우리 장소만, 켜면 주변 가게까지', async () => {
  const shop = val(await sys("insert into places (source, source_id, name, category, address, lat, lng, is_public) values ('open', 'pin1', '공공 가게', '카페', '서울', 37.55, 127.05, true) returning id"))
  const has = async (k, id, every) => (await near(k, '', every)).some(r => r.id === id)
  assert.deepEqual([await has('c', shop, false), await has('c', shop, true)], [false, true])
  await as('a', 'insert into saves (place_id) values ($1)', [shop])
  assert.deepEqual([await has('a', shop, false), await has('b', shop, false), await has('c', shop, false)], [true, true, false], '저장한 곳은 우리에게만 보인다')
  await sys("update places set is_public = true where id = $1", [solo])
  assert.equal(await has('c', solo, false), true, '회원이 공개한 곳은 모두에게 보인다')
  const all = await near('a'); assert.equal(new Set(all.map(r => r.id)).size, all.length)
  await sys("update places set is_public = false where id = $1", [solo]); await sys('delete from places where id = $1', [shop])
})

const cats = k => as(k, 'select our_bucket_categories()').then(val)
const cat = (k, title, added = [], removed = [], id = null) => as(k, 'select save_bucket_category($1, $2, $3, $4)', [title, added, removed, id]).then(val)
let spring
test('버킷 카테고리: 둘이 함께 만들고 고치며 남은 볼 수 없다', async () => {
  spring = await cat('a', ' 봄에  가기 ', [solo])
  assert.deepEqual((await cats('b')).map(c => [c.name, c.personal, c.places]), [['봄에 가기', false, [solo]]])
  await fails(cat('b', '봄에가기'), /same_category/)
  await fails(cat('b', '  '), /check constraint/)
  await fails(cat('b', '가'.repeat(13)), /check constraint/)
  await cat('b', null, [place], [], spring)
  await cat('a', '벚꽃', [], [solo], spring)
  assert.deepEqual((await cats('a')).map(c => [c.name, c.places]), [['벚꽃', [place]]])
  assert.equal((await cats('c')).length, 0)
  await fails(cat('c', '훔치기', [], [], spring), /not_found/)
  await fails(as('c', 'select delete_bucket_category($1)', [spring]), /not_found/)
  await fails(cat('c', '남의 장소', [solo]), /not_found/)
  assert.equal((await cats('c')).length, 0, '실패하면 카테고리도 남지 않는다')
  await fails(as('a', 'select * from bucket_categories'), /permission denied/)
  await fails(as('a', 'select * from bucket_category_places'), /permission denied/)
  await fails(as(null, 'select our_bucket_categories()'), /permission denied/)
})

test('버킷 카테고리: 혼자 만든 것은 바꾸기 전까지 나만 본다. 20개까지, 합친 장소도 따라간다', async () => {
  const own = val(await sys("insert into bucket_categories (owner_id, name) values ($1, '혼자') returning id", [U.a]))
  assert.equal((await cats('b')).length, 1)
  await fails(as('b', 'select share_bucket_category($1)', [own]), /not_found/)
  await as('a', 'select share_bucket_category($1)', [own])
  assert.equal((await cats('b')).length, 2)
  await as('b', 'select delete_bucket_category($1)', [own])
  const e = await cat('e', '내 것', [mine])
  assert.equal((await cats('e'))[0].personal, true)
  await fails(as('e', 'select share_bucket_category($1)', [e]), /not_connected/)
  for (let i = 1; i < 20; i++) await cat('e', '묶음' + i)
  await fails(cat('e', '하나 더'), /category_limit/)
  const x = await reg('a', '카테고리 합칠 곳', { lat: 37.583 }), y = await reg('a', '카테고리 남길 곳', { lat: 37.584 })
  await cat('a', null, [x, y], [place], spring)
  await sys('select private.merge_places($1, $2)', [x, y])
  assert.deepEqual((await cats('a'))[0].places, [y])
  const open = val(await sys("insert into places (source, source_id, name, category, address, sido, sigungu, lat, lng, is_public, seen_on) values ('open', 'cat1', '아직 저장 안 한 곳', '카페', '서울', '서울', '성동구', 37.59, 127.05, true, '2026-09-30') returning id"))
  await cat('b', null, [open], [], spring)
  assert.ok((await as('a', 'select id from our_places()')).some(r => r.id === open), '담으면 저장된다')
})

test('버킷: 장소를 합쳐도 글이 사라지지 않는다', async () => {
  const x = await reg('a', '합칠 곳', { lat: 37.581 }), y = await reg('a', '남길 곳', { lat: 37.582 })
  await note('a', x, '2026-01-01', '하나'); await note('b', x, '2026-01-02', '둘'); await note('a', y, '2026-01-03', '셋')
  await sys('select private.merge_places($1, $2)', [x, y])
  assert.deepEqual((await notes('a', y)).map(n => [n.body, n.visited_on]), [['둘', '2026-01-02'], ['셋\n하나', '2026-01-01']])
  for (const k of ['a', 'b']) await as(k, 'delete from bucket_notes where place_id = $1', [y])
})

const shot = k => `${U[k]}/${crypto.randomUUID()}.jpg`
const post = (k, o = {}) => as(k, 'select save_post($1, $2, $3, $4, $5, $6)', [o.body ?? '좋은 날', o.photos ?? [shot(k)], o.day ?? '2026-01-02', o.open ?? false, o.place ?? null, o.post ?? null]).then(val)
const feed = (k, which = 'us') => as(k, 'select feed($1)', [which]).then(val)
let shop
test('주소: 가까운 가게 주소로 채우고, 멀수록 덜 자세히 쓴다', async () => {
  shop = val(await sys("insert into places (source, source_id, name, category, address, sido, sigungu, lat, lng, is_public) values ('open', 'addr1', '주소 가게', '카페', '서울특별시 성동구 서울숲길 44-1', '서울특별시', '성동구', 36.5, 128.5, true) returning id"))
  const at = (lat, lng = 128.5) => as('a', 'select address_at($1, $2)', [lat, lng]).then(val)
  assert.deepEqual([await at(36.5001), await at(36.501), await at(36.51), await at(33.1, 131)], ['서울특별시 성동구 서울숲길 44-1', '서울특별시 성동구 서울숲길', '서울특별시 성동구', ''])
  const id = val(await as('a', "select register_place('주소 있는 곳', '산책', 36.52, 128.52, address => '서울특별시  성동구 뚝섬로 1')"))
  assert.deepEqual((await sys('select address, sido, sigungu from places where id = $1', [id]))[0], { address: '서울특별시 성동구 뚝섬로 1', sido: '서울특별시', sigungu: '성동구' })
  await sys('delete from places where id = $1', [id])
})

test('피드: 우리 글은 둘만, 공개 글은 대표자 승인 뒤 모두에게', async () => {
  const p1 = shot('a')
  assert.equal(await post('a', { photos: [p1], place: secret }), 'saved')
  assert.deepEqual([(await feed('b')).length, (await feed('c')).length, (await feed('c', 'all')).length], [1, 0, 0])
  const sees = (k, n) => as(k, "select name from storage.objects where name = $1", [n]).then(r => r.length)
  await as('a', "insert into storage.objects (bucket_id, name) values ('photos', $1)", [p1])
  await fails(as('c', "insert into storage.objects (bucket_id, name) values ('photos', $1)", [shot('a')]), /row-level security/)
  assert.deepEqual([await sees('a', p1), await sees('b', p1), await sees('c', p1)], [1, 1, 0])
  await fails(post('c', { photos: [p1] }), /not_found/)
  await fails(post('a', { photos: [] }), /photo_count/)
  await fails(post('a', { day: '2999-01-01' }), /bad_day/)
  const rep = val(await sys('select rep_id from couples where id = $1', [couple])), R = Object.keys(U).find(k => U[k] === rep), S = R === 'a' ? 'b' : 'a'
  assert.equal(await post(S, { body: '공개할래', open: true, place: secret }), 'waiting')
  const w = (await feed(R)).find(x => x.waiting)
  assert.equal((await feed('c', 'all')).length, 0)
  await fails(as(S, "select answer_public('post', $1, true)", [w.id]), /rep_only/)
  await as(R, "select answer_public('post', $1, true)", [w.id])
  const [seen] = await feed('c', 'all')
  assert.deepEqual([seen.body, seen.mine, seen.place, seen.nickname], ['공개할래', false, null, '사람' + S], '비공개 장소 이름은 알려주지 않는다')
  assert.equal(await sees('c', seen.photos[0]), 0); await as(S, "insert into storage.objects (bucket_id, name) values ('photos', $1)", [seen.photos[0]]); assert.equal(await sees('c', seen.photos[0]), 1)
  assert.equal(val(await as('c', 'select like_post($1, true)', [w.id])), 1); assert.equal(val(await as('c', 'select like_post($1, true)', [w.id])), 1)
  await fails(as('c', 'select delete_post($1)', [w.id]), /not_found/)
  await fails(as('c', 'select * from posts'), /permission denied/)
  await as('c', "select report_content('post', $1, 'spam')", [w.id])
  assert.equal((await feed('c', 'all')).length, 0); assert.equal((await feed('d', 'all')).length, 1)
  await as('d', "select block_author('post', $1)", [w.id])
  assert.equal((await feed('d', 'all')).length, 0); assert.equal((await as('d', 'select * from my_blocks()')).length, 1)
  await as('d', 'select unblock($1)', [U[S]]); assert.equal((await feed('d', 'all')).length, 1)
  await as('d', "select report_content('post', $1, 'spam')", [w.id]); await as('e', "select report_content('post', $1, 'spam')", [w.id])
  assert.equal((await feed(R)).find(x => x.id === w.id).hidden, true, '세 명이 신고하면 가린다')
  await fails(as(R, "select report_content('post', $1, 'spam')", [w.id]), /not_found/)
})

test('공개 후기: 날짜를 달리해 3번까지, 별점은 한 팀이 한 표', async () => {
  const rep = val(await sys('select rep_id from couples where id = $1', [couple])), R = Object.keys(U).find(k => U[k] === rep), S = R === 'a' ? 'b' : 'a'
  const rv = (k, stars, day, body = '좋아요', id = null) => as(k, 'select save_review($1, $2, $3, $4, $5)', [shop, stars, body, day, id]).then(val), all = k => as(k, 'select place_reviews($1)', [shop]).then(val)
  assert.equal(await rv(R, 5, '2026-01-01'), 'saved')
  await fails(rv(S, 3, '2026-01-01'), /same_day/)
  assert.equal(await rv(S, 2, '2026-02-01'), 'waiting')
  assert.equal(await rv('c', 1, '2026-01-05'), 'saved')
  assert.deepEqual([(await all('c')).average, (await all('c')).teams, (await all('c')).list.length], [3, 2, 2])
  const w = (await all(R)).list.find(x => x.waiting); await as(R, "select answer_public('review', $1, true)", [w.id])
  const now = await all('c'); assert.deepEqual([now.average, now.teams, now.list.find(x => x.id === w.id).nth], [2.3, 2, 2], '팀 평균 3.5와 1점의 평균')
  assert.equal(await rv(R, 5, '2026-03-01'), 'saved')
  await fails(rv(R, 5, '2026-04-01'), /review_limit/)
  const mineR = (await all(R)).list.find(x => x.mine && x.visited_on === '2026-03-01')
  await fails(rv(R, 5, '2026-02-01', '겹침', mineR.id), /same_day/); await rv(R, 4, '2026-03-02', '고침', mineR.id)
  await fails(rv('c', 5, '2026-02-02', '남의 글', mineR.id), /not_found/); await fails(rv('c', 9, '2026-02-02'), /bad_stars/)
  await fails(as(R, "select save_review($1, 5, '', '2026-01-01')", [secret]), /private_place/)
  assert.ok((await as('e', 'select * from places_in(36.4, 128.4, 36.6, 128.6)')).some(r => r.id === shop), '후기가 있는 가게는 모두의 지도에 보인다')
  await as('c', "select report_content('review', $1, 'fake')", [mineR.id]); assert.ok(!(await all('c')).list.some(x => x.id === mineR.id))
  await as(R, 'select delete_review($1)', [mineR.id])
})

const terr = (k, r) => as(k, 'select territory($1)', [r]).then(val)
let spots
test('점령: 누적 점수가 더 높아야 주인이 바뀌고, 둘은 한 팀이다', async () => {
  spots = []
  for (let i = 0; i < 5; i++) spots.push(val(await sys("insert into places (source, source_id, name, category, address, sido, sigungu, lat, lng, is_public) values ('open', $1, $1, '카페', '충청북도 청주시 상당구', '충청북도', '청주시 상당구', 36.6, 127.5, true) returning id", ['war' + i])))
  const inn = (k, i) => sys("insert into checkins (user_id, place_id, day) values ($1, $2, '2026-01-01')", [U[k], spots[i]])
  await inn('c', 0); await inn('c', 1)
  let t = await terr('d', '충북')
  assert.deepEqual([t.owner.name, t.owner.duo, t.top, t.ranks.length, t.towns.map(x => x.region)], ['사람c', false, 20, 1, ['충북 청주시']])
  await inn('a', 0); await inn('b', 0)
  assert.equal((await terr('a', '충북')).mine.score, 10, '둘이 같은 장소를 인증해도 한 번')
  await inn('b', 1); t = await terr('a', '충북')
  assert.deepEqual([t.mine.score, t.owner.name], [20, '사람c'], '같은 점수면 그대로')
  await inn('a', 2); t = await terr('a', '충북 청주시')
  assert.deepEqual([t.mine.score, t.owner.ours, t.owner.duo, t.log.length], [30, true, true, 2])
  const al = val(await as('c', 'select alerts()')); assert.deepEqual(al.list.filter(x => x.kind === 'lost').map(x => x.title).sort(), ['충북', '충북 청주시'])
  await as('a', "update profiles set rank_show = 'anon' where id = $1", [U.a])
  assert.equal((await terr('c', '충북')).owner.name, '익명 회원'); assert.notEqual((await terr('b', '충북')).owner.name, '익명 회원')
  await as('a', "update profiles set rank_show = 'name' where id = $1", [U.a])
  // 좋아요: 같은 팀이 누른 것은 빼고, 취소하면 빠진다
  await sys("insert into posts (author_id, photos, place_id, day, is_public) values ($1, array['x'], $2, '2026-01-01', true)", [U.c, spots[3]])
  const id = val(await sys("select id from posts where photos = array['x']"))
  await as('d', 'select like_post($1, true)', [id]); await as('c', 'select like_post($1, true)', [id])
  assert.deepEqual([(await terr('c', '충북')).mine.score, (await terr('c', '충북')).month[0].score > 0], [31, true])
  assert.equal((await terr('c', '충북')).owner.name, '사람c', '31점이면 되찾는다')
  await as('d', 'select like_post($1, false)', [id]); assert.equal((await terr('c', '충북')).mine.score, 30)
  assert.equal((await terr('c', '충북')).owner.name, '사람c', '30 대 30이면 주인은 그대로')
  assert.equal(val(await as('c', 'select my_territory()')).visits, 3)
  await fails(as('a', 'select * from territories'), /permission denied/)
})

test('댓글, 팔로우, 알림', async () => {
  const id = val(await sys("select id from posts where photos = array['x']")), list = k => as(k, 'select post_comments($1)', [id]).then(val)
  assert.ok(!val(await as('a', 'select alerts()')).list.some(x => ['partner_post', 'wait'].includes(x.kind) && x.who === '사람a'), '내 글은 상대방 소식으로 나오지 않는다')
  const c1 = val(await as('d', "select add_comment($1, ' 저도 가볼래요 ')", [id]))
  await fails(as('d', "select add_comment($1, '  ')", [id]), /check constraint/)
  assert.deepEqual((await list('e')).map(c => [c.body, c.mine, c.can_delete]), [['저도 가볼래요', false, false]]); assert.equal((await list('c'))[0].can_delete, true)
  await fails(as('e', 'select delete_comment($1)', [c1]), /not_found/)
  const mineOnly = (await feed('a')).find(p => !p.is_public && p.mine)
  await fails(as('c', "select add_comment($1, '몰래')", [mineOnly.id]), /not_found/); await as('b', "select add_comment($1, '우리끼리')", [mineOnly.id])
  await fails(as('c', 'select member($1)', [U.e]), /not_found/, '공개 활동이 없는 회원은 볼 수 없다')
  await as('e', 'select follow($1, true)', [U.c]); await fails(as('e', 'select follow($1, true)', [U.e]), /not_found/)
  assert.deepEqual([(await feed('e', 'follow')).length, (await feed('b', 'follow')).length], [1, 0])
  const m = val(await as('e', 'select member($1)', [U.c])); assert.deepEqual([m.nickname, m.following, m.followers, m.posts], ['사람c', true, 1, 1])
  const al = val(await as('c', 'select alerts()')); assert.deepEqual(['comment', 'follow'].map(k => al.list.filter(x => x.kind === k).length), [1, 1]); assert.ok(al.fresh >= 2)
  await as('c', 'select see_alerts()'); assert.equal(val(await as('c', 'select alerts()')).fresh, 0)
  await as('c', "select block_author('comment', $1)", [c1]); assert.equal((await list('c')).length, 0); assert.equal((await feed('d', 'all')).some(p => p.id === id), false)
  await as('c', 'select unblock($1)', [U.d]); await as('c', 'select delete_comment($1)', [c1])
})

test('프로필 꾸미기: 내 사진만 쓰고, 공개로 활동한 회원 것만 보인다', async () => {
  const look = (k, o = {}) => as(k, 'select save_look($1, $2, $3, $4, $5, $6)', [o.bio ?? '', o.avatar ?? null, o.cover ?? null, o.frame ?? 0, o.theme ?? 0, o.flag ?? 0]).then(val)
  const p1 = shot('c'), p2 = shot('c'), e1 = shot('e'), sees = (k, n) => as(k, 'select name from storage.objects where name = $1', [n]).then(r => r.length)
  for (const [k, n] of [['c', p1], ['c', p2], ['e', e1]]) await as(k, "insert into storage.objects (bucket_id, name) values ('photos', $1)", [n])
  assert.deepEqual(await look('c', { bio: ' 성수  카페 ', avatar: p1, frame: 2, theme: 3, flag: 4 }), [])
  await fails(look('d', { avatar: p1 }), /not_found/); await fails(look('c', { bio: '가'.repeat(51) }), /check constraint/); await fails(look('c', { frame: 9 }), /check constraint/)
  assert.equal(await sees('d', p1), 1); assert.equal(await sees('d', p2), 0, '프로필에 쓰지 않은 사진은 보이지 않는다')
  const m = val(await as('d', 'select member($1)', [U.c])); assert.deepEqual([m.bio, m.avatar, m.frame, m.theme], ['성수 카페', p1, 2, 3])
  assert.deepEqual(await look('c', { bio: '바꿈', avatar: p2, flag: 4 }), [p1], '쓰지 않게 된 사진을 알려준다')
  await look('e', { avatar: e1, bio: '비밀' }); assert.equal(await sees('a', e1), 0)
  assert.deepEqual(Object.keys(val(await as('a', 'select faces($1)', [[U.c, U.e]]))), [U.c])
  assert.equal((await terr('d', '충북')).owner.flag, 4)
  await fails(as('a', "update profiles set bio = 'x' where id = $1", [U.a]), /permission denied/)
  for (const k of ['a', 'd', 'e']) await as(k, "select report_content('profile', $1, 'sexual')", [U.c])
  const h = val(await as('d', 'select member($1)', [U.c])); assert.deepEqual([h.bio, h.avatar, await sees('d', p2)], ['', null, 0], '세 명이 신고하면 사진과 소개를 가린다')
  await sys("update profiles set look_hidden = false, avatar = null where id = $1", [U.c]); await sys("delete from storage.objects where name = any($1)", [[p1, p2, e1]])
})

test('주소로 찾기: 같은 번호를 먼저, 없으면 가까운 번호를 알려준다', async () => {
  await sys("insert into places (source, source_id, name, category, address, sido, sigungu, lat, lng, is_public) select 'open', 'ad' || i, 'ad' || i, '카페', a, s, g, 37 + i * 0.01, 127, true from (values (1, '서울특별시 성동구 연무장길 12', '서울특별시', '성동구'), (2, '서울특별시 성동구 연무장길 20-1', '서울특별시', '성동구'), (3, '부산광역시 중구 연무장길 12', '부산광역시', '중구'), (4, '서울특별시 성동구 연무장길 12', '서울특별시', '성동구'), (5, '서울특별시 성동구 연무장5길 12', '서울특별시', '성동구')) v(i, a, s, g)")
  const find = q => as('c', 'select * from find_address($1)', [q]).then(r => r.map(x => [x.address, x.exact]))
  assert.deepEqual(await find('서울 성동구 연무장길 12'), [['서울특별시 성동구 연무장길 12', true]])
  assert.deepEqual((await find('연무장길 12')).map(x => x[0]), ['부산광역시 중구 연무장길 12', '서울특별시 성동구 연무장길 12'])
  assert.deepEqual((await find('서울시 연무장길 19'))[0], ['서울특별시 성동구 연무장길 20-1', false])
  assert.deepEqual([await find('성수'), await find('없는길이름 3'), await find("'; drop table"), await find('')], [[], [], [], []])
  await sys("delete from places where source_id ~ '^ad[0-9]'")
})

test('장소 지우기: 등록한 사람만, 남이 쓰고 있으면 우리 지도에서만 뺀다', async () => {
  const mk = name => as('a', "select register_place($1, '카페', 36.9, 127.9, different => true, address => '충청북도 충주시 어딘가 1')", [name]).then(val)
  const x = await mk('지울 카페'), y = await mk('남이 쓰는 카페')
  await fails(as('b', 'select delete_place($1)', [x]), /not_creator/); await fails(as('a', 'select delete_place($1)', [shop]), /not_creator/)
  assert.deepEqual([val(await as('a', 'select can_delete_place($1)', [x])), val(await as('b', 'select can_delete_place($1)', [x]))], [true, false])
  await sys("insert into checkins (user_id, place_id) values ($1, $2)", [U.a, x]); assert.equal((await terr('a', '충북 충주시')).owner.ours, true)
  assert.equal(val(await as('a', 'select delete_place($1)', [x])), 'deleted')
  assert.deepEqual([(await sys('select 1 from places where id = $1', [x])).length, (await terr('a', '충북 충주시')).owner], [0, null], '점령 점수도 함께 빠진다')
  await sys('update places set is_public = true where id = $1', [y]); await as('c', 'insert into saves (place_id) values ($1)', [y])
  assert.equal(val(await as('a', 'select delete_place($1)', [y])), 'left')
  assert.ok(!(await as('a', 'select id from our_places()')).some(r => r.id === y)); assert.ok((await as('c', 'select id from our_places()')).some(r => r.id === y))
  await sys('delete from places where id = $1', [y])
})

test('대표자는 둘 다 동의해야 바뀐다', async () => {
  await as('a', 'select request_rep_change()')
  await fails(as('a', 'select answer_rep_change(true)'), /need_partner/)
  await as('b', 'select answer_rep_change(true)')
  assert.equal((await as('a', 'select rep_id from couples'))[0].rep_id, U.b)
})

test('연결 끊기: 공개 장소는 내려가고, 저장과 방문일은 각자에게 남는다', async () => {
  await as('a', 'insert into saves (place_id) values ($1) on conflict do nothing', [solo])
  const before = (await as('a', 'select id from our_places()')).length
  await as('a', 'select disconnect_couple()')
  assert.equal((await courses('b')).length, 0, '코스는 만든 사람에게 남는다')
  assert.deepEqual((await courses('a'))[0].stops.map(r => r.id), [secret, place, solo], '담긴 장소도 그대로 보인다')
  assert.equal((await as('a', 'select id from places where id = $1', [secret])).length, 1)
  await fails(as('b', 'select finish_course($1)', [trip]), /not_found/)
  assert.equal((await as('b', 'select * from checkins where user_id <> auth.uid()')).length, 0)
  assert.ok(!(await near('e')).some(r => r.id === place))
  assert.ok((await as('c', 'select id from our_places()')).some(r => r.id === place), '이미 저장한 사람에게는 계속 보인다')
  const a = (await as('a', 'select id from our_places()')).map(r => r.id)
  assert.ok(a.length < before && a.includes(solo))
  assert.equal((await as('b', 'select id from our_places()')).some(r => r.id === solo), true)
  assert.equal((await as('a', 'select * from visits where user_id = $1', [U.b])).length, 0)
  assert.equal((await as('a', 'select * from bucket_notes where couple_id is not null')).length, 2, '둘이 쓴 후기는 30일 동안 볼 수 있다')
  assert.equal((await as('a', 'delete from bucket_notes where couple_id is not null returning id')).length, 0)
  assert.equal((await sys('select 1 from posts where is_public and author_id <> $1', [U.c])).length + (await sys("select 1 from reviews where couple_id is not null and not down")).length, 0, '함께 공개한 글은 내려간다')
  assert.equal((await feed('a')).length, 1, '내가 쓴 글은 남는다')
  assert.deepEqual([(await terr('a', '충북')).mine.score, (await terr('b', '충북')).mine.score], [20, 20], '끊으면 각자 인증한 점수로 돌아간다')
  assert.equal((await cats('a')).length, 0, '둘이 쓰던 카테고리는 해제하면 보이지 않는다')
  assert.equal((await notes('a', solo)).length, 0, '해제한 뒤에는 버킷에 나오지 않는다')
  assert.equal(val(await sys('select private.purge_ended_couples()')), 0)
  await sys("update couples set purge_at = now() - interval '1 minute' where id = $1", [couple])
  assert.equal((await as('a', 'select * from bucket_notes where couple_id is not null')).length, 0)
  assert.equal(val(await sys('select private.purge_ended_couples()')), 1)
  assert.ok((await as('a', 'select id from our_places()')).some(r => r.id === solo))
})

test('탈퇴하면 계정과 내 기록이 지워지고, 남이 저장한 장소는 남는다', async () => {
  await as('b', 'select delete_my_account()')
  assert.equal((await sys('select * from auth.users where id = $1', [U.b])).length, 0)
  assert.equal((await sys('select * from saves where user_id = $1', [U.b])).length, 0)
  assert.ok((await as('a', 'select id from our_places()')).some(r => r.id === solo))
  await sys('select private.purge_ended_couples()')
  assert.equal((await sys("select * from places where name = '링크 카페'")).length, 0, '아무도 쓰지 않는 비공개 장소는 지운다')
  await as('e', 'select create_couple()')
  await as('e', 'select delete_my_account()')
})

test('만료된 초대는 쓸 수 없다', async () => {
  await as('a', 'select create_couple()')
  const t = val(await as('a', 'select create_invite()'))
  await sys("update couple_invites set expires_at = now() - interval '1 minute'")
  await fails(as('d', 'select accept_invite($1)', [t]), /invalid_invite/)
})

test('우리 프로필과 주소로 찾는 글', async () => {
  const mk = async (id, name) => { await sys('insert into auth.users values ($1)', [id]); U[name] = id; await as(name, 'insert into profiles (id, nickname) values ($1, $2)', [id, name]) }
  for (const [i, k] of ['p', 'q', 'r'].entries()) await mk(`00000000-0000-4000-8000-0000000077${i}0`, k)
  const team = (k, name, o = {}) => as(k, 'select save_team($1, $2, $3, null, 0, 1, $4, $5, $6)', [name, '소개', o.avatar ?? null, o.shown ?? true, o.ig ?? '', o.yt ?? ''])
  await fails(team('p', '우리'), /not_connected/)
  await as('p', 'select create_couple()'); await as('q', 'select accept_invite($1)', [val(await as('p', 'select create_invite()'))])
  await fails(team('p', ' '), /need_name/); await fails(team('p', '가'.repeat(21)), /check constraint/); await fails(team('p', '우리', { yt: 'https://evil.com' }), /check constraint/); await fails(team('p', '우리', { ig: 'a b' }), /check constraint/)
  const f = k => `${U[k]}/00000000-0000-4000-8000-000000000001.jpg`
  await fails(team('q', '우리', { avatar: f('p') }), /not_found/); await team('p', '봄봄이네', { avatar: f('p'), yt: '@ourly_official' })
  await team('q', '봄봄 커플', { avatar: f('p') }) // 상대방 사진은 그대로 둘 수 있다
  assert.equal((await as('q', 'select name from couples'))[0].name, '봄봄 커플')
  const post = (k, o) => as(k, 'select save_post($1, $2, $3, $4, $5, null, $6, $7)', [o.body ?? '', o.photos ?? [], '2026-12-01', o.open ?? true, o.place ?? null, o.video ?? '', o.address ?? ''])
  await fails(post('p', {}), /photo_count/); await fails(post('p', { video: '<script>' }), /photo_count|bad_video/)
  await sys("insert into places (source, source_id, name, category, address, sido, sigungu, lat, lng, is_public, seen_on) values ('open', 'ad1', '주소 카페', '카페', '서울특별시 성동구 연무장길 77, 2층 (성수동2가)', '서울특별시', '성동구', 37.54, 127.05, true, '2026-09-30')")
  const pl = (await sys("select id from places where source_id = 'ad1'"))[0].id
  await post('p', { body: '주소 글', video: 'abcdefghijk', address: '서울 성동구 연무장길 77 1층 주소카페' })
  await post('q', { body: '다른 번호', video: 'abcdefghijk', address: '성동구 연무장길 7' }); assert.deepEqual(await as('r', "select search_posts('연무장길 7')").then(val), [], '승인 전'); await as('p', "select answer_public('post', $1, true)", [(await sys("select id from posts where body = '다른 번호'"))[0].id]); await post('p', { body: '비밀', video: 'abcdefghijk', address: '성동구 연무장길 77', open: false })
  const find = async (k, q) => val(await as(k, 'select search_posts($1)', [q])).map(x => x.body).sort()
  assert.deepEqual(await find('r', '서울시 성동구 연무장길 77'), ['주소 글']); assert.deepEqual(await find('r', '연무장길 77'), ['주소 글']); assert.deepEqual(await find('r', '부산 성동구 연무장길 77'), [])
  assert.deepEqual(await find('r', '성동구 연무장길 7'), ['다른 번호'])
  assert.ok((await find('r', '연무장길')).includes('주소 글')); assert.ok((await find('q', '연무장길 77')).includes('비밀')); assert.deepEqual(await find('r', '%'), [])
  const at = val(await as('r', 'select posts_at($1)', [pl])); assert.deepEqual(at.map(x => [x.body, x.team.name, x.video]), [['주소 글', '봄봄 커플', 'abcdefghijk']])
  const see = async () => val(await as('r', 'select member($1)', [U.p]))
  assert.deepEqual([(await see()).team.yt, (await see()).posts], ['', 2]); assert.equal(val(await as('r', "select feed('member', null, 20, $1)", [U.p])).length, 2)
  await as('r', 'select follow($1, true)', [U.p]); assert.equal(val(await as('r', "select feed('follow')")).length, 2)
  await as('r', 'select follow($1, false)', [U.q]); assert.equal((await see()).following, false)
  const pic = async () => (await as('r', "select name from storage.objects where name = $1", [f('p')])).length
  await as('p', "insert into storage.objects (bucket_id, name) values ('photos', $1)", [f('p')]); assert.equal(await pic(), 1)
  await team('q', '봄봄 커플', { avatar: f('p'), shown: false }); assert.deepEqual([(await see()).team, (await see()).posts], [null, 1]); assert.equal(await pic(), 0)
  await team('p', '봄봄 커플', { avatar: f('p') }); await as('r', "select block_author('profile', $1)", [U.q])
  assert.equal((await see()).team, null, '한 명을 차단하면 우리 이름을 보이지 않는다'); assert.deepEqual(await find('r', '성동구 연무장길'), ['주소 글'])
  await as('p', 'select disconnect_couple()'); assert.equal((await as('p', 'select name from couples')).length <= 1, true)
})

test('점령 순위의 우리 프로필과 영상 3개', async () => {
  for (const [i, k] of ['s', 't', 'v'].entries()) { U[k] = `00000000-0000-4000-8000-0000000008${i}0`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  await as('s', 'select create_couple()'); await as('t', 'select accept_invite($1)', [val(await as('s', 'select create_invite()'))])
  const pic = `${U.s}/00000000-0000-4000-8000-000000000002.jpg`
  await as('s', "select save_team('별이네', '', $1, null, 2, 0, true, '', '')", [pic]); await as('s', "insert into storage.objects (bucket_id, name) values ('photos', $1)", [pic])
  await fails(as('v', 'select member($1)', [U.s]), /not_found/)
  await sys("insert into places (source, source_id, name, category, address, sido, sigungu, lat, lng, is_public, seen_on) values ('open', 'rk1', '순위 카페', '카페', '울산 남구 삼산로 1', '울산', '남구', 35.5, 129.3, true, '2026-09-30')")
  await sys("insert into checkins (user_id, place_id) select $1, id from places where source_id = 'rk1'", [U.t])
  const own = async () => val(await as('v', "select territory('울산')")).owner
  let o = await own(); assert.deepEqual([o.name, o.avatar, o.frame, [U.s, U.t].includes(o.who)], ['별이네', pic, 2, true])
  assert.equal(val(await as('v', 'select member($1)', [o.who])).team.name, '별이네'); assert.equal((await as('v', 'select name from storage.objects where name = $1', [pic])).length, 1)
  await sys("update profiles set rank_show = 'anon' where id = $1", [U.t]); o = await own(); assert.deepEqual([o.state, o.who, o.avatar], ['anon', undefined, undefined])
  await fails(as('v', 'select member($1)', [U.s]), /not_found/); assert.equal((await as('v', 'select name from storage.objects where name = $1', [pic])).length, 0)
  const post = (v, one = '') => as('v', "select save_post('영상', '{}', '2026-12-01', true, null, null, $1, '', $2)", [one, v])
  const ids = ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd']
  await fails(post(ids), /bad_video/); await fails(post([ids[0], ids[0]]), /bad_video/); await fails(post(['x']), /bad_video/); await fails(post([]), /photo_count/)
  await post(ids.slice(0, 3)); await post(null, ids[3]); assert.deepEqual(val(await as('v', 'select feed()')).map(p => p.videos), [[ids[3]], ids.slice(0, 3)])
})

test('글에 넣은 장소: 자동 저장, 데이트 수, 점령, 전국 순위', async () => {
  for (const [i, k] of ['m', 'n'].entries()) { U[k] = `00000000-0000-4000-8000-0000000007${i}0`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  await sys("insert into places (source, source_id, name, category, address, sido, sigungu, lat, lng, is_public, seen_on) select 'open', 'jj' || i, '제주 ' || i, '카페', '제주 서귀포시 바다로 ' || i, '제주', '서귀포시', 33.2, 126.5, true, '2026-09-30' from generate_series(1, 7) i")
  const pl = (await sys("select id from places where source_id like 'jj%' order by source_id")).map(x => x.id)
  const post = (p, day = '2026-12-01', id = null, open = false) => as('m', "select save_post('글', '{}', $1, $2, $3, $4, 'aaaaaaaaaaa')", [day, open, p, id])
  const days = async () => val(await as('m', 'select cardinality(our_days())')), terr = async (r, k = 'n') => val(await as(k, 'select territory($1)', [r]))
  await post(pl[0]); assert.equal(await days(), 1)
  assert.deepEqual((await as('m', 'select * from our_places()')).map(p => [p.id, p.saved, new Date(p.visited_on).toISOString().slice(0, 10)]), [[pl[0], true, '2026-12-01']])
  let t = await terr('제주'); assert.deepEqual([t.owner.name, t.top, (await terr('제주 서귀포시')).top], ['m', 10, 10])
  await post(pl[0], '2026-12-05'); assert.equal(await days(), 2, '다시 간 날도 센다'); assert.equal((await terr('제주')).top, 10, '같은 장소는 한 번')
  await sys('insert into checkins (user_id, place_id) values ($1, $2)', [U.m, pl[0]]); assert.equal((await terr('제주')).top, 10); await sys('delete from checkins where user_id = $1', [U.m])
  // 취소한 뒤 글을 고쳐도 되살아나지 않는다
  await as('m', 'delete from visits where place_id = $1', [pl[0]]); await as('m', 'delete from saves where place_id = $1', [pl[0]]); assert.equal(await days(), 0)
  const id = (await sys('select id from posts where author_id = $1 order by created_at limit 1', [U.m]))[0].id
  await post(pl[0], '2026-12-02', id); assert.equal((await as('m', 'select * from our_places()')).length, 0)
  for (const p of pl.slice(1)) await post(p); assert.equal((await terr('제주')).top, 40, '하루에 글 5개까지')
  assert.ok(val(await as('n', 'select town_map()')).some(x => x.region === '제주 서귀포시' && x.owner.name === 'm')); assert.ok(val(await as('n', 'select town_map()')).every(x => x.region.includes(' ')))
  const all = await terr('전체'); assert.equal(all.owner, null); assert.equal(all.ranks.find(x => x.name === 'm').score, 40); assert.ok(all.towns.some(x => x.region === '제주' && x.owner.name === 'm')); assert.ok(all.log.some(x => x.region === '제주'))
  assert.equal(val(await as('m', 'select my_territory()')).visits, 4)
  for (const x of await sys('select id from posts where author_id = $1', [U.m])) await as('m', 'select delete_post($1)', [x.id])
  assert.equal((await terr('제주')).owner, null, '글을 지우면 점수도 빠진다')
  await fails(as('m', 'select * from private.been()'), /permission denied/)
})

test('문의: 켠 우리에게만, 둘과 보낸 사람만 본다', async () => {
  for (const [i, k] of ['g', 'h', 'i', 'j'].entries()) { U[k] = `00000000-0000-4000-8000-0000000006${i}0`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  await as('g', 'select create_couple()'); await as('h', 'select accept_invite($1)', [val(await as('g', 'select create_invite()'))])
  await as('g', "select save_team('문의네', '', null, null, 0, 0, true, '', '')"); await as('g', "select save_post('공개', '{}', '2026-12-01', true, null, null, 'aaaaaaaaaaa')")
  const send = (k, body = '안녕하세요', kind = '협찬·광고') => as(k, 'select send_inquiry($1, $2, $3)', [U.g, kind, body]), box = async k => val(await as(k, 'select inquiries_of($1)', [U.g]))
  await fails(send('i'), /ask_closed/); await fails(as('i', 'select set_ask(true)'), /not_connected/); await as('h', 'select set_ask(true)')
  assert.equal(val(await as('i', 'select member($1)', [U.g])).team.ask, true)
  await fails(send('h'), /not_found/); await fails(send('i', ' '), /check constraint/); await fails(send('i', 'x', '이상한 것'), /check constraint/); await fails(send('i', 'x'.repeat(501)), /check constraint/)
  await send('i', '협찬 드려요'); await send('i', '둘'); await send('i', '셋'); await fails(send('i'), /wait_reply/)
  assert.deepEqual([(await box('g')).length, (await box('h')).length, (await box('i')).length, (await box('j')).length], [3, 3, 3, 0])
  const id = (await box('h')).find(x => x.body === '협찬 드려요').id
  await fails(as('j', "select reply_inquiry($1, '몰래')", [id]), /not_found/); await fails(as('i', "select reply_inquiry($1, '내가')", [id]), /not_found/); await fails(as('j', 'select delete_inquiry($1)', [id]), /not_found/); await fails(as('i', 'select * from inquiries'), /permission denied/)
  await as('h', "select reply_inquiry($1, '좋아요')", [id]); assert.equal((await box('i')).find(x => x.id === id).reply, '좋아요')
  const kinds = async k => val(await as(k, 'select alerts()')).list.filter(x => x.kind.startsWith('inquiry')).map(x => [x.kind, x.who])
  assert.equal((await kinds('g')).length, 3); assert.deepEqual(await kinds('i'), [['inquiry_reply', '문의네']])
  const second = (await box('g')).find(x => x.body === '둘').id; await as('g', "select report_content('inquiry', $1, 'spam')", [second]); assert.equal((await box('g')).length, 2)
  await fails(as('j', "select report_content('inquiry', $1, 'spam')", [id]), /not_found/)
  await as('g', "select block_author('inquiry', $1)", [id]); assert.deepEqual([(await box('g')).length, (await box('h')).length], [0, 0]); await fails(send('i'), /not_found/)
  await as('g', 'select disconnect_couple()'); await fails(send('j'), /not_found/); assert.equal((await box('g')).length, 0)
})

test('장소 요청: 운영자만 승인하고, 승인하면 요청한 사람 지도에 핀이 생긴다', async () => {
  for (const [i, k] of ['운영', '손님', '남'].entries()) { U[k] = `00000000-0000-4000-8000-0000000005${i}0`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  const ask = (name, address = '인천 옹진군 영흥면 선재로317번길 17', cat = '숙소') => as('손님', 'select request_place($1, $2, $3)', [name, cat, address]), wait = k => as(k, 'select place_requests_wait()').then(val)
  await fails(as('손님', "select private.make_admin('손님')"), /permission denied/); await fails(sys("select private.make_admin('없는 이름')"), /회원이 없어요/); await sys("select private.make_admin('운영')")
  assert.deepEqual([val(await as('운영', 'select am_admin()')), val(await as('손님', 'select am_admin()'))], [true, false])
  await ask('하루 모텔'); await fails(ask('하루모텔'), /already_requested/); await fails(ask('x', '짧'), /check constraint/); await fails(ask('y', undefined, '팝업'), /bad_kind/); await ask('다른 곳')
  await fails(wait('손님'), /not_found/); const list = await wait('운영'); assert.deepEqual(list.map(x => x.name), ['하루 모텔', '다른 곳'])
  const say = (k, id, ok, lat = 37.2, lng = 126.5, text = '') => as(k, 'select answer_place_request($1, $2, $3, $4, null, $5)', [id, ok, lat, lng, text])
  await fails(say('손님', list[0].id, true), /not_found/); await fails(say('운영', list[0].id, true, null, null), /need_pin/)
  await say('운영', list[0].id, true); await say('운영', list[1].id, false, null, null, '주소를 찾지 못했어요'); await fails(say('운영', list[0].id, true), /not_found/)
  const [pl] = await as('손님', 'select * from our_places()'); assert.deepEqual([pl.name, pl.address, pl.lat, pl.saved, pl.is_public], ['하루 모텔', '인천 옹진군 영흥면 선재로317번길 17', 37.2, true, false])
  assert.equal((await as('남', 'select id from places where id = $1', [pl.id])).length, 0); assert.equal((await as('운영', 'select id from places where id = $1', [pl.id])).length, 0)
  assert.equal(val(await as('손님', 'select can_delete_place($1)', [pl.id])), true); assert.deepEqual(val(await as('손님', 'select my_place_requests()')).map(x => x.status).sort(), ['done', 'no'])
  assert.deepEqual(val(await as('손님', 'select alerts()')).list.map(x => x.kind).filter(k => k.startsWith('place')).sort(), ['place_no', 'place_ok']); assert.equal(val(await as('남', 'select my_place_requests()')).length, 0)
  await fails(as('손님', 'select * from place_requests'), /permission denied/)
})

test('카테고리: 운영자만 바꾸고, 쓰는 것은 지우지 못한다', async () => {
  const save = (k, key, label, o = {}) => as(k, 'select save_kind($1, $2, $3, $4, $5, $6)', [key, label, o.color ?? '#e86a97', o.icon ?? 'star', o.timed ?? false, o.shown ?? true]).then(val)
  const kinds = async () => (await as('손님', 'select key, label, shown, sort from place_kinds order by sort'))
  await fails(save('손님', null, '쇼핑'), /not_found/); await fails(as('손님', "update place_kinds set label = 'x'"), /permission denied/); await fails(as('손님', "select sort_kinds(array['음식'])"), /not_found/)
  assert.equal(await save('운영', null, ' 쇼핑 '), '쇼핑'); await fails(save('운영', null, '카페'), /same_kind/); await fails(save('운영', null, '아주아주 긴 이름이에요'), /check constraint/); await fails(save('운영', null, 'x', { color: 'red' }), /check constraint/)
  await save('운영', '음식', '맛집'); const again = await save('운영', null, '음식'); assert.match(again, /^음식-/); await as('운영', 'select delete_kind($1)', [again])
  const mk = (cat, name, end = null) => as('손님', "select register_place($1, $2, 35.1, 128.1, different => true, ends_on => $3)", [name, cat, end]).then(val)
  const id = await mk('쇼핑', '새 가게'); await fails(as('운영', "select delete_kind('쇼핑')"), /kind_used/); await fails(mk('없음', 'z'), /bad_kind/); await fails(mk('팝업', 'z'), /need_end/)
  await save('운영', '쇼핑', '쇼핑', { shown: false }); await fails(mk('쇼핑', '또 가게'), /bad_kind/)
  await as('손님', "select set_place_kind($1, '카페')", [id]); await fails(as('남', "select set_place_kind($1, '음식')", [id]), /not_found/); await fails(as('운영', "select set_place_kind($1, '음식')", [id]), /not_found/, '남의 비공개 장소는 운영자도 못 바꾼다')
  await fails(as('손님', "select set_place_kind($1, '팝업')", [id]), /kind_needs_end/); await fails(as('손님', "select set_place_kind($1, '쇼핑')", [id]), /bad_kind/)
  const open = (await sys("select id from places where source_id = 'ad1'"))[0].id; await as('운영', "select set_place_kind($1, '전시')", [open]); assert.equal((await sys('select category from places where id = $1', [open]))[0].category, '전시'); await fails(as('손님', "select set_place_kind($1, '카페')", [open]), /not_found/)
  await as('운영', "select delete_kind('쇼핑')"); await as('운영', "select sort_kinds(array['음식','카페','숙소','놀거리','전시','산책','팝업'])"); assert.deepEqual((await kinds()).slice(0, 3).map(k => k.label), ['맛집', '카페', '숙소'])
  for (const k of ['카페', '숙소', '놀거리', '전시', '산책']) await save('운영', k, k, { shown: false }); await fails(save('운영', '음식', '맛집', { shown: false }), /last_kind/)
})

test('데이트 수: 장소 없는 글도 날짜로 센다', async () => {
  U['날'] = '00000000-0000-4000-8000-000000000400'; await sys('insert into auth.users values ($1)', [U['날']]); await as('날', "insert into profiles (id, nickname) values ($1, '날')", [U['날']])
  const pl = (await sys("select id from places where source_id = 'ad1'"))[0].id
  const post = (day, p = null) => as('날', "select save_post('', '{}', $1, false, $2, null, 'aaaaaaaaaaa')", [day, p]), n = async () => val(await as('날', 'select cardinality(our_days())'))
  await post('2026-12-01', pl); await post('2026-12-02'); await post('2026-12-03'); assert.equal(await n(), 3)
  await post('2026-12-03'); assert.equal(await n(), 3, '같은 날은 한 번')
  const spots = async () => val(await as('날', 'select our_spots()')); assert.equal(await spots(), 1)
  const other = (await sys("select id from places where source_id = 'jj1'"))[0].id, at = a => as('날', "select save_post('', '{}', '2026-12-01', false, null, null, 'aaaaaaaaaaa', $1)", [a])
  await post('2026-12-01', other); assert.deepEqual([await n(), await spots()], [3, 2], '같은 날 두 곳은 데이트 1, 활동 2'); await post('2026-12-02', other); assert.equal(await spots(), 2)
  await at('부산 수영구 광안로 9'); await at('부산 수영구 광안로 9, 2층'); await at('서울 성동구 연무장길 77'); assert.equal(await spots(), 3, '주소만 적은 글도 세고, 이미 센 장소의 주소는 겹쳐 세지 않는다')
  await as('날', 'delete from visits where place_id = $1', [other]); await as('날', "delete from visits where place_id = $1", [pl]); assert.equal(await spots(), 2)
})

test('함께 할 일: 둘이 같이 고치고, 남은 볼 수 없다', async () => {
  for (const [i, k] of ['장', '봄', '밖'].entries()) { U[k] = `00000000-0000-4000-8000-0000000003${i}0`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  const add = (k, t, id = null) => as(k, 'select save_todo($1, $2)', [t, id]).then(val), list = k => as(k, 'select our_todos()').then(val), tick = (k, id, day) => as(k, 'select check_todo($1, $2)', [id, day])
  const own = await add('장', '혼자 적은 것'); await as('장', 'select create_couple()'); await as('봄', 'select accept_invite($1)', [val(await as('장', 'select create_invite()'))])
  assert.equal((await list('봄')).length, 0); assert.equal((await list('장'))[0].personal, true); await fails(as('봄', 'select share_todo($1)', [own]), /not_found/); await as('장', 'select share_todo($1)', [own])
  const id = await add('봄', '  캠핑   가기 '); assert.deepEqual((await list('장')).map(t => t.title), ['캠핑 가기', '혼자 적은 것'])
  await fails(add('장', ' '), /empty_todo/); await fails(add('장', '가'.repeat(41)), /check constraint/); await fails(tick('밖', id, '2026-12-01'), /not_found/); await fails(as('밖', 'select delete_todo($1)', [id]), /not_found/); await fails(add('밖', 'x', id), /not_found/); await fails(tick('장', id, '2099-01-01'), /bad_day/)
  await tick('장', id, '2026-12-01'); assert.deepEqual((await list('봄')).find(t => t.id === id).checks, [{ mine: false, day: '2026-12-01' }]); await tick('봄', id, '2026-12-02'); await tick('장', id, '2026-12-03')
  assert.deepEqual((await list('장')).find(t => t.id === id).checks.map(c => [c.mine, c.day]).sort(), [[false, '2026-12-02'], [true, '2026-12-03']]); await tick('봄', id, null); assert.equal((await list('장')).find(t => t.id === id).checks.length, 1)
  // 장소와 할 일을 한 번에 담고, 카테고리로 묶는다
  const cat = val(await as('장', "select save_bucket_category('겨울')")), cat2 = val(await as('봄', "select save_bucket_category('집에서')")), cats = k => as(k, 'select our_bucket_categories()').then(val)
  const pl = (await sys("select id from places where source_id = 'jj2'"))[0].id, put = (k, t, p, c) => as(k, 'select add_bucket($1, $2, $3)', [t, p, c]).then(val), rows = k => as(k, 'select * from our_bucket()')
  await put('장', '차 마시기', pl, cat); const buy = await put('봄', '장보기', null, cat2); assert.deepEqual((await rows('봄')).map(r => [r.place.id, r.title]), [[pl, '차 마시기']])
  assert.deepEqual((await cats('장')).map(c => [c.name, c.places.length, c.todos.length]), [['겨울', 1, 0], ['집에서', 0, 1]])
  await as('봄', 'select set_bucket_category($1, $2)', [cat2, pl]); assert.deepEqual((await cats('장')).map(c => c.places.length), [0, 1], '하나만 고른다'); await as('봄', 'select set_bucket_category(null, null, $1)', [buy])
  await as('봄', 'select fill_category($1, $2, $3)', [cat, [pl], [buy]]); assert.deepEqual((await cats('장')).map(c => [c.places.length, c.todos.length]), [[1, 1], [0, 0]]); await fails(as('밖', 'select fill_category($1, $2, $3)', [cat, [], []]), /not_found/)
  await fails(as('밖', 'select set_bucket_category($1, $2)', [cat, pl]), /not_found/); await fails(as('밖', 'select set_bucket_category(null, null, $1)', [buy]), /not_found/); await fails(put('밖', '', null, null), /empty_todo/); await fails(put('밖', 'x', pl, cat), /not_found/)
  await as('장', 'select arrange_categories($1, $2)', [[cat2, cat], [cat]]); assert.deepEqual((await cats('봄')).map(c => [c.name, c.hidden]), [['집에서', false], ['겨울', true]]); await as('밖', 'select arrange_categories($1, $2)', [[cat, cat2], [cat2]]); assert.equal((await cats('봄'))[0].hidden, false)
  await as('장', 'select name_bucket($1, $2)', [pl, '']); assert.equal((await rows('봄'))[0].title, null)
  await fails(as('밖', 'select remove_bucket($1)', [pl]), /not_found/); await as('봄', 'select remove_bucket($1)', [pl]); assert.deepEqual([(await rows('장')).length, (await rows('봄')).length], [0, 0]); assert.equal((await as('장', 'select * from our_places()')).length, 1, '지도 저장은 남는다')
  await as('봄', 'insert into saves (place_id) values ($1)', [pl]); assert.equal((await rows('장')).length, 1, '다시 저장하면 돌아온다')
  await as('봄', 'select remove_bucket($1)', [pl]); await as('장', 'select set_bucket_category($1, $2)', [cat, pl]); assert.equal((await rows('봄')).length, 1, '카테고리에 담으면 돌아온다')
  await add('장', '겨울 캠핑', id); await as('장', 'select delete_todo($1)', [own]); await as('봄', 'select delete_todo($1)', [buy]); assert.deepEqual((await list('봄')).map(t => t.title), ['겨울 캠핑'])
  for (const t of ['bucket_todos', 'bucket_todo_checks', 'bucket_titles', 'bucket_removed', 'bucket_category_todos']) await fails(as('밖', `select * from ${t}`), /permission denied/)
  await as('봄', 'select disconnect_couple()'); assert.equal((await list('장')).length, 0)
})

test('운영자 도구: 신고함, 장소 신고, 정지, 점수', async () => {
  const mk = async (k, i) => { U[k] = `00000000-0000-4000-8000-0000000021${i}`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], '이름' + k]) }
  for (const [i, k] of ['운', '갑', '을', '병', '정'].entries()) await mk(k, 10 + i)
  await sys("select private.make_admin('이름운')"); const rpc = (k, q, p = []) => as(k, `select ${q}`, p).then(val)
  for (const q of ['admin_reports()', 'admin_place_reports()', "admin_members('')", 'admin_points()', 'admin_counts()', 'feedback_list(true)', "save_notice('a', 'b')", `suspend_member('${U['을']}', 3, 'x')`, `admin_points_of('${U['을']}')`]) await fails(as('갑', `select ${q}`), /not_found/)
  const pl = (await sys("insert into places (source, source_id, name, category, address, sido, sigungu, lat, lng, is_public) values ('open', 'adm1', '신고 카페', '카페', '강원 양구군 1', '강원', '양구군', 38.1, 127.99, true), ('open', 'adm2', '신고카페 본점', '카페', '강원 양구군 1', '강원', '양구군', 38.101, 127.99, true) returning id")).map(r => r.id)
  const write = (k, place, open = true) => as(k, "select save_post('안녕', '{}', '2026-01-02', $1, $2, null, '', '', array['abcdefghijk'])", [open, place])
  await write('을', pl[0]); const id = (await sys('select id from posts where author_id = $1', [U['을']]))[0].id
  const before = (await rpc('운', 'admin_counts()')).reports
  await as('갑', "select report_content('post', $1, 'spam')", [id]); await as('병', "select report_content('post', $1, 'abuse')", [id])
  assert.equal((await rpc('운', 'admin_counts()')).reports, before + 1); let r = (await rpc('운', 'admin_reports()')).find(x => x.item === id); assert.deepEqual([r.n, r.nickname, r.view.text, r.reasons], [2, '이름을', '안녕', ['abuse', 'spam']])
  await rpc('운', "answer_report('post', $1, true)", [id]); assert.equal((await rpc('정', "feed('all')")).some(p => p.id === id), false); await rpc('운', "answer_report('post', $1, false)", [id]); assert.equal((await rpc('정', "feed('all')")).some(p => p.id === id), true); assert.equal((await rpc('운', 'admin_reports(true)')).some(x => x.item === id), true)
  // 점수: 글 점수 끄기, 한 곳만 빼기, 모두 빼기
  const own = () => sys("select team from territories where region = '강원 양구군'").then(x => x[0]?.team), team = 'u:' + U['을']
  assert.equal(await own(), team);
  await rpc('운', 'cut_points($1, $2, true)', [U['을'], pl[0]]); assert.notEqual(await own(), team); await rpc('운', 'cut_points($1, $2, false)', [U['을'], pl[0]]); await rpc('운', 'cut_points($1, null, true)', [U['을']]); assert.notEqual(await own(), team)
  assert.equal((await rpc('운', 'admin_points()')).list.find(x => x.id === U['을']).cut, true); assert.equal((await rpc('운', 'admin_points_of($1)', [U['을']])).list[0].name, '신고 카페'); await rpc('운', 'cut_points($1, null, false)', [U['을']])
  // 장소 신고
  await as('갑', "insert into place_reports (place_id, kind, same_as) values ($1, 'duplicate', $2)", [pl[1], pl[0]]); await as('갑', "insert into place_reports (place_id, kind) values ($1, 'wrong')", [pl[0]])
  const list = await rpc('운', 'admin_place_reports()'); assert.deepEqual([list.find(x => x.kind === 'duplicate').same.name, list.find(x => x.kind === 'wrong').name], ['신고 카페', '신고 카페'])
  await rpc('운', "answer_place_report($1, 'duplicate', 'merge')", [pl[1]]); assert.equal((await sys('select merged_into from places where id = $1', [pl[1]]))[0].merged_into, pl[0])
  await rpc('운', "fix_place($1, '바른 카페', '강원 화천군 2', 38.11, 127.7)", [pl[0]]); assert.equal(await own(), undefined); assert.equal((await sys("select team from territories where region = '강원 화천군'"))[0].team, team); assert.equal((await rpc('운', 'admin_place_reports()')).some(x => x.place === pl[0]), false)
  // 정지: 공개 활동만 막고 혼자 쓰는 기록은 된다
  await fails(as('운', 'select suspend_member($1, 7, $2)', [U['을'], '']), /need_reason/); await fails(as('운', "select suspend_member($1, 7, 'x')", [U['운']]), /is_admin/)
  await rpc('운', "suspend_member($1, 7, '도배')", [U['을']]); await fails(write('을', pl[0]), /suspended/); await write('을', pl[0], false); await fails(as('을', "select add_comment($1, 'x')", [id]), /suspended/)
  await fails(as('을', 'update posts set is_public = true'), /permission/); assert.equal((await rpc('을', 'alerts()')).list.some(x => x.kind === 'stopped' && x.title === '도배'), true); assert.equal((await rpc('운', "admin_members('이름을')"))[0].reason, '도배')
  await rpc('운', 'suspend_member($1, 0)', [U['을']]); await write('을', pl[0])
  await fails(as('을', 'select * from private.suspensions'), /permission/); await fails(as('을', 'select private.set_hidden($1, $2, true)', ['post', id]), /permission/)
})

test('버킷 알림: 상대방이 담거나 하면 알린다', async () => {
  await as('갑', 'select create_couple()'); const t = val(await as('갑', 'select create_invite()')); await as('을', 'select accept_invite($1)', [t])
  const id = val(await as('갑', "select add_bucket('같이 캠핑')")), pl = (await sys("select id from places where source_id = 'adm1'"))[0].id; await as('갑', "select add_bucket('바다 보기', $1)", [pl]); await as('을', "select check_todo($1, '2026-01-02')", [id])
  const kinds = async k => val(await as(k, 'select alerts()')).list.map(x => x.kind).filter(x => /todo|bucket/.test(x)).sort()
  assert.deepEqual([await kinds('을'), await kinds('갑')], [['bucket_new', 'todo_new'], ['todo_done']])
})

test('코스 공개: 다녀온 코스만, 대표자 승인, 순위와 후기', async () => {
  const pl = (await sys("insert into places (source, source_id, name, category, address, sido, sigungu, lat, lng, is_public) values ('open', 'cs1', '코스하나', '카페', '강원 속초시 1', '강원', '속초시', 38.2, 128.59, true), ('open', 'cs2', '코스둘', '음식', '강원 속초시 2', '강원', '속초시', 38.21, 128.59, true) returning id")).map(r => r.id)
  const mine = await reg('을', '비밀 장소', { category: '음식', lat: 38.3, lng: 128.5 }), rpc = (k, q, p = []) => as(k, `select ${q}`, p).then(val), pub = (k, a = '') => rpc(k, `public_courses(${a})`)
  const id = await rpc('을', "save_course('속초 하루', $1)", [[...pl, mine]]); await fails(as('을', 'select share_course($1, true)', [id]), /course_not_done/); await as('을', "select finish_course($1, '2026-01-03')", [id]); await fails(as('을', 'select share_course($1, true)', [id]), /course_private_place/)
  const v = async () => (await sys('select version from courses where id = $1', [id]))[0].version
  await rpc('을', "save_course('속초 하루', $1, null, $2, $3)", [pl, id, await v()]); assert.equal(await rpc('을', "share_course($1, true, '바다가 좋아요')", [id]), 'waiting'); assert.equal((await pub('병')).some(c => c.id === id), false); await fails(as('을', 'select answer_course($1, true)', [id]), /rep_only/)
  assert.equal((await as('갑', 'select * from our_courses()')).find(c => c.id === id).can_ok, true); assert.equal((await rpc('갑', 'alerts()')).list.some(x => x.kind === 'course_wait'), true); await rpc('갑', 'answer_course($1, true)', [id])
  const c = (await pub('병')).find(x => x.id === id); assert.deepEqual([c.memo, c.stops.length, c.likes, c.ours, 'done_on' in c], ['바다가 좋아요', 2, 0, false, false]); assert.equal((await pub('병', "'hot', '강원'")).some(x => x.id === id), true); assert.equal((await pub('병', "'hot', '제주'")).some(x => x.id === id), false)
  assert.equal(await rpc('병', 'like_course($1, true)', [id]), 1); const made = await rpc('병', 'copy_course($1)', [id]); assert.notEqual(made, id); await rpc('병', "save_course_review($1, 4, '좋았어요')", [id]); await rpc('병', "save_course_review($1, 5, '또 갈래요')", [id])
  const d = (await pub('정', `'hot', '', '${id}'`))[0]; assert.deepEqual([d.copies, d.reviews, Number(d.average), d.likes], [1, 1, 5, 1]); await fails(as('갑', 'select save_course_review($1, 5)', [id]), /not_found/); await fails(as('갑', 'select copy_course($1)', [id]), /not_found/)
  const rv = (await rpc('정', 'course_reviews_of($1)', [id]))[0].id; await as('정', "select report_content('course_review', $1, 'abuse')", [rv]); assert.equal((await rpc('정', 'course_reviews_of($1)', [id])).length, 0); assert.equal((await rpc('운', 'admin_reports()')).some(x => x.kind === 'course_review' && x.nickname === '이름병'), true)
  assert.equal((await rpc('갑', 'alerts()')).list.filter(x => /^course_(like|review)/.test(x.kind)).length, 2)
  await rpc('을', "save_course('바꾼 이름', $1, null, $2, $3)", [pl, id, await v()]); assert.equal((await pub('병')).some(x => x.id === id), false, '고치면 공개가 풀린다')
  await as('갑', 'select share_course($1, true)', [id]); await as('갑', 'select disconnect_couple()'); assert.equal((await pub('병')).some(x => x.id === id), false, '연결을 끊으면 내려간다')
})

test('글 저장, 날짜별 보기, 공지와 요청', async () => {
  const rpc = (k, q, p = []) => as(k, `select ${q}`, p).then(val); await as('을', "select save_post('제주', '{}', '2025-11-05', true, null, null, '', '', array['abcdefghijk'])")
  const id = (await sys("select id from posts where body = '제주'"))[0].id; await rpc('병', 'keep_post($1, true)', [id]); assert.deepEqual((await rpc('병', "feed('saved')")).map(p => [p.id, p.kept]), [[id, true]]); await rpc('병', 'keep_post($1, false)', [id]); assert.equal((await rpc('병', "feed('saved')")).length, 0)
  const secret = (await sys('select id from posts where author_id = $1 and not is_public limit 1', [U['을']]))[0].id; await fails(as('병', 'select keep_post($1, true)', [secret]), /not_found/)
  const now = await rpc('을', 'posts_in()'), old = await rpc('을', 'posts_in($1)', [now.older]); assert.deepEqual([now.month, now.newer, old.month, old.list.length, old.older], ['2026-01-01', null, '2025-11-01', 1, null]); assert.equal((await rpc('정', 'posts_in()')).list.length, 0)
  await rpc('운', "save_notice('새 소식', '내용', true)"); assert.equal((await rpc('병', 'notice_list()'))[0].title, '새 소식'); assert.equal((await rpc('병', 'alerts()')).list.some(x => x.kind === 'notice'), true)
  await rpc('병', "send_feedback('기능', '다크 모드')"); const f = (await rpc('운', 'feedback_list(true)'))[0]; assert.deepEqual([f.who, f.body], ['이름병', '다크 모드']); assert.equal((await rpc('정', 'feedback_list()')).length, 0)
  await rpc('운', "answer_feedback($1, 'plan', '준비할게요')", [f.id]); assert.equal((await rpc('병', 'feedback_list()'))[0].answer, '준비할게요'); await fails(as('정', 'select delete_feedback($1)', [f.id]), /not_found/)
  for (const t of ['course_likes', 'course_reviews', 'post_saves', 'notices', 'feedback', 'bucket_adds']) await fails(as('정', `select * from ${t}`), /permission denied/)
})

test('등급과 체험권: 등급은 심사로만, 체험권은 기능만 연다', async () => {
  const rpc = (k, q, p = []) => as(k, `select ${q}`, p).then(val), ok = async (k, key) => (await rpc(k, 'my_perks()')).perks.find(x => x.key === key).ok, ig = 'https://www.instagram.com/x'
  for (const [i, k] of ['가', '나', '다', '라'].entries()) { U[k] = `00000000-0000-4000-8000-0000000022${i}0`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], '회원' + k]) }
  await as('가', 'select create_couple()'); await as('나', 'select accept_invite($1)', [val(await as('가', 'select create_invite()'))])
  for (const q of ['admin_grades()', `set_tier('${U['가']}', 2)`, `give_pass('${U['가']}', 7)`, "save_code('ABCD', 7, 1)", "lock_perk('frame', true)", "switch_code('ABCD', true)"]) await fails(as('가', `select ${q}`), /not_found/)
  await fails(as('가', 'select apply_tier(1, $1)', [ig]), /tier_short/); await fails(as('나', 'select apply_tier(1, $1)', [ig]), /tier_rep/)
  const pl = (await sys("select id from places where source_id = 'cs1'"))[0].id
  for (let d = 1; d <= 3; d++) await sys("insert into reviews (place_id, author_id, stars, visited_on) values ($1, $2, 5, $3)", [pl, U['가'], `2026-01-0${d}`]); for (let d = 4; d <= 5; d++) await sys("insert into reviews (place_id, author_id, stars, visited_on) values ($1, $2, 5, $3)", [pl, U['나'], `2026-01-0${d}`])
  await fails(as('가', "select apply_tier(1, 'javascript:alert(1)')"), /tier_sns/); await rpc('가', 'apply_tier(1, $1)', [ig]); await fails(as('가', 'select apply_tier(1, $1)', [ig]), /tier_waiting/)
  const q = (await rpc('운', 'admin_grades()')).requests[0]; assert.deepEqual([q.nickname, q.reviews, q.now, q.tier], ['회원가', 5, 0, 1]); await fails(as('운', 'select answer_tier($1, false)', [q.id]), /need_reason/); await rpc('운', 'answer_tier($1, true)', [q.id])
  assert.deepEqual([(await rpc('나', 'my_perks()')).tier, (await rpc('다', 'member($1)', [U['가']])).tier, (await rpc('나', 'alerts()')).list.some(x => x.kind === 'tier' && x.n === 1)], [1, 1, true]); await fails(as('운', 'select set_tier($1, 3)', [U['가']]), /partner_first/)
  await rpc('운', 'set_tier($1, 2)', [U['나']]); assert.equal((await rpc('다', 'creators()')).some(x => [U['가'], U['나']].includes(x.id)), true); await rpc('운', 'set_tier($1, 3)', [U['가']]); await rpc('운', 'set_tier($1, 0)', [U['나']]); assert.equal((await rpc('가', 'my_perks()')).tier, 0)
  // 체험권: 기능만 열리고 등급은 그대로, 연장과 종료
  assert.deepEqual([await ok('다', 'stat'), await ok('다', 'frame')], [false, true]); await fails(as('다', 'select my_reach()'), /perk_locked/); await rpc('운', 'give_pass($1, 7)', [U['다']]); await rpc('운', 'give_pass($1, 7)', [U['다']])
  const p = await rpc('다', 'my_perks()'); assert.equal(p.tier, 0); assert.equal(Math.round((new Date(p.until) - Date.now()) / 864e5), 14); assert.equal((await rpc('다', 'my_reach()')).posts, 0); assert.equal((await rpc('운', "admin_members('회원다')"))[0].pass !== null, true); await rpc('운', 'give_pass($1, 0)', [U['다']]); assert.equal(await ok('다', 'stat'), false)
  // 코드: 둘이 합쳐 한 번, 사람 수 제한, 멈추기
  await rpc('운', "save_code('open14', 14, 2)"); await fails(as('운', "select save_code('OPEN14', 14, 2)"), /same_code/); await fails(as('운', "select save_code('가나다라', 14, 2)"), /code_shape/); assert.equal(await rpc('가', "redeem_code(' open-14 ')"), 14); await fails(as('나', "select redeem_code('OPEN14')"), /used_code/); assert.equal(await ok('나', 'stat'), true)
  await rpc('운', "switch_code('OPEN14', true)"); await fails(as('다', "select redeem_code('OPEN14')"), /bad_code/); await rpc('운', "switch_code('OPEN14', false)"); await rpc('다', "redeem_code('OPEN14')"); await fails(as('라', "select redeem_code('OPEN14')"), /code_gone/)
  // 잠그면 새로 바꿀 수 없고 쓰던 것은 남는다
  const look = (k, f, t = 0) => rpc(k, "save_look('', null, null, $1, $2, 0)", [f, t]); await look('라', 2, 3); await rpc('운', "lock_perk('frame', true)"); await rpc('운', "lock_perk('theme', true)"); await look('라', 2, 3); await fails(look('라', 3, 3), /perk_locked/); await look('라', 0, 0); await look('다', 3); await fails(look('다', 3, 1), /perk_locked/)
  await as('가', "select save_team('둘이', '', null, null, 0, 0, true, '', '')"); await rpc('가', 'set_ask(true)'); await rpc('운', "lock_perk('ask', true)"); await as('다', "select send_inquiry($1, '기타', '안녕')", [U['가']]); await rpc('운', 'give_pass($1, 0)', [U['나']]); await fails(as('다', "select send_inquiry($1, '기타', '안녕')", [U['가']]), /ask_closed/)
  await as('나', 'select disconnect_couple()'); await fails(as('라', 'select * from tier_requests'), /permission denied/); await fails(as('라', 'select * from private.passes'), /permission denied/)
})

test('날짜 가리기, 팔로워 공개, 태그, 답글, 추천, 코드', async () => {
  const rpc = (k, q, p = []) => as(k, `select ${q}`, p).then(val)
  for (const [i, k] of ['하나', '두리', '세찌'].entries()) { U[k] = `00000000-0000-4000-8000-0000000023${i}0`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  const post = (k, o = {}) => as(k, "select save_post($1, '{}', $2, $3, null, $4, '', '', array['abcdefghijk'], $5, $6)", [o.body ?? '글', o.day ?? '2026-02-17', o.open ?? true, o.id ?? null, o.fans ?? false, o.tags ?? []]), find = async (k, body, which = 'all') => (await rpc(k, `feed('${which}')`)).find(p => p.body === body)
  await post('하나', { body: '비 오는 날', tags: ['#비오는 날', '비오는날', '성수'] }); assert.deepEqual([(await find('하나', '비 오는 날', 'us')).day, (await find('두리', '비 오는 날')).day, (await find('두리', '비 오는 날')).tags], ['2026-02-17', '2026-02-01', ['비오는날', '성수']])
  await fails(post('하나', { tags: ['a!'] }), /bad_tag/); await fails(post('하나', { tags: ['1', '2', '3', '4', '5', '6'] }), /bad_tag/); assert.equal((await rpc('두리', "feed('all', null, 20, null, '성수')")).length, 1); assert.equal((await rpc('두리', 'top_tags()')).includes('성수'), true)
  await post('하나', { body: '팔로워만', fans: true, tags: ['비밀'] }); assert.equal(await find('두리', '팔로워만'), undefined); await as('두리', 'select follow($1, true)', [U['하나']]); assert.equal((await find('두리', '팔로워만')).fans, true); assert.equal(await find('세찌', '팔로워만'), undefined); assert.equal((await rpc('두리', 'top_tags()')).includes('비밀'), false)
  const id = (await find('두리', '비 오는 날')).id, secret = (await find('두리', '팔로워만')).id; await fails(as('세찌', 'select add_comment($1, $2)', [secret, 'x']), /not_found/)
  const c = await rpc('두리', 'add_comment($1, $2)', [id, '좋아요']), r = await rpc('세찌', 'add_comment($1, $2, $3)', [id, '저도요', c]), r2 = await rpc('하나', 'add_comment($1, $2, $3)', [id, '고마워요', r]); const list = await rpc('하나', 'post_comments($1)', [id]); assert.deepEqual([list.find(x => x.id === r).reply_to, list.find(x => x.id === r2).reply_to], [c, c]); await fails(as('두리', 'select add_comment($1, $2, $3)', [secret, 'x', c]), /not_found/)
  assert.deepEqual((await rpc('두리', 'alerts()')).list.filter(x => x.kind === 'reply').map(x => x.title).sort(), ['고마워요', '저도요']); assert.equal((await rpc('하나', 'alerts()')).list.filter(x => x.kind === 'comment').length, 2)
  await fails(as('두리', "select pick_item('post', $1, true)", [id]), /not_found/); await rpc('운', "pick_item('post', $1, true)", [id]); await fails(as('운', "select pick_item('post', $1, true)", [secret]), /pick_public/); assert.deepEqual((await rpc('세찌', 'picked_posts()')).map(p => [p.id, p.picked, p.can_pick]), [[id, true, false]])
  const mine = await rpc('하나', 'my_codes()'); assert.match(mine.me, /^OU-[A-Z2-9]{8}$/); assert.deepEqual([mine.us, (await rpc('하나', 'my_codes()')).me], [null, mine.me]); assert.equal((await rpc('운', 'admin_members($1)', [mine.me.toLowerCase()]))[0].nickname, '하나'); assert.equal(JSON.stringify(await rpc('두리', 'member($1)', [U['하나']])).includes(mine.me), false)
  const pl = (await sys("select id from places where source_id = 'cs2'"))[0].id; await as('하나', "select save_review($1, 5, '굿', '2026-02-17')", [pl]); const day = async k => (await rpc(k, 'place_reviews($1)', [pl])).list.find(x => x.nickname === '하나').visited_on; assert.deepEqual([await day('하나'), await day('두리')], ['2026-02-17', '2026-02-01'])
  assert.equal((await rpc('운', 'admin_stats()')).days.length, 7); assert.equal((await rpc('운', 'admin_history()')).some(x => x.action === 'pick'), true); for (const q of ['admin_stats()', 'admin_history()', 'push_ready()']) await fails(as('하나', `select ${q}`), /not_found/)
})

test('다시 연결하기: 30일 안에 둘 다 동의해야 기록이 돌아온다', async () => {
  const rpc = (k, q, p = []) => as(k, `select ${q}`, p).then(val); await as('하나', 'select create_couple()'); await as('두리', 'select accept_invite($1)', [val(await as('하나', 'select create_invite()'))])
  assert.equal(await rpc('하나', 'my_rejoin()'), null); await as('하나', "select add_bucket('캠핑')"); await as('하나', "insert into anniversaries (couple_id, title, on_date) select couple_id, '첫 여행', '2026-02-01' from couple_members where user_id = $1", [U['하나']]).catch(() => {}); await as('두리', 'select disconnect_couple()')
  assert.deepEqual([(await rpc('하나', 'my_rejoin()')).state, (await rpc('하나', 'our_todos()')).length], ['none', 0]); await as('하나', 'select ask_rejoin()'); await fails(as('하나', 'select answer_rejoin(true)'), /need_partner/); assert.deepEqual([(await rpc('하나', 'my_rejoin()')).state, (await rpc('두리', 'my_rejoin()')).state], ['asked', 'got']); assert.equal((await rpc('두리', 'alerts()')).list.some(x => x.kind === 'rejoin'), true)
  await as('두리', 'select answer_rejoin(false)'); await as('하나', 'select ask_rejoin()'); assert.equal((await rpc('두리', 'my_rejoin()')).state, 'none', '거절당하면 다시 요청할 수 없다')
  await as('하나', 'select create_couple()'); await as('두리', 'select ask_rejoin()'); await as('하나', 'select answer_rejoin(true)'); assert.equal((await rpc('두리', 'our_todos()'))[0].title, '캠핑'); assert.equal(await rpc('두리', 'my_rejoin()'), null); assert.match((await rpc('두리', 'my_codes()')).us, /^US-/)
  await as('두리', 'select disconnect_couple()'); await sys("update couples set purge_at = now() - interval '1 day' where status = 'ended'"); assert.equal(await rpc('하나', 'my_rejoin()'), null); await fails(as('하나', 'select ask_rejoin()'), /rejoin_gone/)
})

test('앱을 꺼도 오는 알림: 받을 사람 것만 한 번씩, 한 번만 가져갈 수 있다', async () => {
  const rpc = (k, q, p = []) => as(k, `select ${q}`, p).then(val), key = 'B'.repeat(87), end = n => `https://fcm.googleapis.com/fcm/send/${n}`, sub = (k, n) => as(k, 'select save_push($1, $2, $3)', [end(n), key, 'a'.repeat(22)])
  await fails(as('하나', 'select set_push_keys($1, $2, $3)', [key, 'k'.repeat(43), 'https://x.app']), /not_found/); await rpc('운', 'set_push_keys($1, $2, $3)', [key, 'k'.repeat(43), 'https://x.app']); await fails(as('운', 'select set_push_keys($1, $2, $3)', [key, 'k'.repeat(43), 'https://y.app']), /push_done/)
  await fails(as('하나', 'select save_push($1, $2, $3)', ['https://evil.com/fcm.googleapis.com/', key, 'a'.repeat(22)]), /push_bad/); await fails(as('하나', 'select save_push($1, $2, $3)', ['https://evilgoogleapis.com/x', key, 'a'.repeat(22)]), /push_bad/)
  await sys("create schema net"); await sys('create table net.calls (url text, body jsonb)'); await sys("create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language sql as $$ insert into net.calls values (url, body); select 1::bigint $$")
  await sub('하나', 1); const run = () => sys('select private.send_push()').then(val), last = async () => { const c = (await sys('select * from net.calls order by ctid desc limit 1'))[0]; return as(null, 'select take_push($1, $2)', [c.body.id, c.body.token]).then(val).then(x => ({ ...x, c })) }
  await run(); await run(); assert.equal(await run(), 0); const id = (await rpc('두리', "feed('all')")).find(p => p.body === '비 오는 날').id; await rpc('두리', 'add_comment($1, $2)', [id, '알림 시험']); await rpc('세찌', 'add_comment($1, $2)', [id, '하나 더'])
  assert.equal(await run(), 1); const got = await last(); assert.equal(got.c.url, 'https://x.app/api/push'); assert.deepEqual([got.load.length, got.load[0].subs[0].endpoint, got.load[0].list.map(x => x.title)], [1, end(1), ['알림 시험', '하나 더']]); assert.equal(await as(null, 'select take_push($1, $2)', [got.c.body.id, got.c.body.token]).then(val), null, '두 번은 못 가져간다'); await fails(as('하나', 'select take_push($1, $2)', [got.c.body.id, got.c.body.token]), /permission denied/)
  assert.equal(await run(), 0); await rpc('하나', "set_push('social', false)"); await rpc('두리', 'add_comment($1, $2)', [id, '꺼둔 알림']); assert.equal(await run(), 0); await rpc('하나', "set_push('social', true)"); assert.equal(await run(), 0, '꺼둔 동안의 소식은 나중에 오지 않는다')
  await as(null, 'select finish_push($1, $2, $3)', [got.c.body.id, 'x', [got.load[0].subs[0].id]]); assert.equal((await sys('select count(*)::int n from private.push_subs'))[0].n, 1); await as(null, 'select finish_push($1, $2, $3)', [got.c.body.id, got.c.body.token, [got.load[0].subs[0].id]]); assert.equal((await sys('select count(*)::int n from private.push_subs'))[0].n, 0)
  // 같은 휴대폰에서 다른 사람이 켜면 앞 사람에게는 가지 않는다
  await sub('하나', 2); await sub('두리', 2); assert.deepEqual((await sys('select user_id from private.push_subs')).map(x => x.user_id), [U['두리']]); await fails(as('하나', 'select try_push()'), /push_none/); assert.equal(await rpc('두리', 'try_push()'), true)
  const today = (await sys("select ((now() at time zone 'Asia/Seoul')::date + 3)::text d"))[0].d; await sys("insert into places (source, source_id, name, category, address, lat, lng, is_public, ends_on) values ('open', 'pop1', '봄 팝업', '음식', '서울', 37.5, 127, true, $1)", [today]); await as('두리', 'insert into saves (place_id) values ($1)', [(await sys("select id from places where source_id = 'pop1'"))[0].id]); await sys("update profiles set birthday = '2000-05-05' where id = $1", [U['두리']])
  assert.equal(val(await sys('select private.send_days()')), 1); const d = (await last()).load[0].days; assert.deepEqual([d.popups[0].name, d.popups[0].left, d.people[0].birthday], ['봄 팝업', 3, '2000-05-05']); assert.equal((await rpc('두리', 'ending_soon()'))[0].name, '봄 팝업'); await rpc('두리', 'drop_push($1)', [end(2)]); assert.equal(val(await sys('select private.send_days()')), 0)
  for (const t of ['private.push_config', 'private.push_subs', 'rejoins']) await fails(as('하나', `select * from ${t}`), /permission denied/)
})

test('작은 사진은 큰 사진을 볼 수 있는 사람만 본다', async () => {
  const path = `${U['세찌']}/00000000-0000-4000-8000-0000000000aa.jpg`, small = path.replace('.jpg', '_t.jpg'); for (const n of [path, small]) await sys("insert into storage.objects (bucket_id, name) values ('photos', $1)", [n])
  const see = async k => (await as(k, "select name from storage.objects where name = any ($1)", [[path, small]])).length
  assert.deepEqual([await see('세찌'), await see('하나')], [2, 0]); await as('세찌', "select save_post('사진', $1, '2026-02-01', false)", [[path]]); assert.equal(await see('하나'), 0); await as('세찌', "select save_post('사진', $1, '2026-02-01', true, null, (select (x ->> 'id')::uuid from jsonb_array_elements(feed('us')) x where x ->> 'body' = '사진'))", [[path]]); assert.equal(await see('하나'), 2)
})

test('맞팔로우: 팔로우하면 알림이 가고, 공개 글이 없는 회원도 맞팔로우할 수 있다', async () => {
  for (const [i, k] of ['에이', '비이'].entries()) { U[k] = `00000000-0000-4000-8000-0000000025${i}0`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  await as('에이', "select save_post('공개', '{}', '2026-02-01', true, null, null, '', '', array['abcdefghijk'])"); await fails(as('에이', 'select follow($1, true)', [U['비이']]), /not_found/)
  await as('비이', 'select follow($1, true)', [U['에이']]); const got = async () => val(await as('에이', 'select alerts()')).list.find(x => x.kind === 'follow'); assert.deepEqual([(await got()).ref, (await got()).title], [U['비이'], null]); assert.equal(val(await as('에이', 'select member($1)', [U['비이']])).follows_me, true)
  await as('에이', 'select follow($1, true)', [U['비이']]); assert.equal((await got()).title, 'on'); assert.equal(val(await as('비이', 'select alerts()')).list.some(x => x.kind === 'follow'), true)
})

test('추억: 만난 날 전이나 끊기 전의 사진은 나오지 않는다. 회원 찾기, 별점, 결혼한 날, 알림 시점', async () => {
  const ks = ['엠', '엔', '오', '피']
  for (const [i, k] of ks.entries()) { U[k] = `00000000-0000-4000-8000-00000000280${i}`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k + '_회원']) }
  const day = async e => val(await sys(`select to_char(((now() at time zone 'Asia/Seoul')::date ${e})::date, 'YYYY-MM-DD')`)), mem = async k => val(await as(k, 'select our_memory()'))
  const put = (k, d, open = false) => as(k, 'select save_post($1, $2, $3, $4)', ['글', [`${U[k]}/${crypto.randomUUID()}.jpg`], d, open])
  assert.equal(await mem('엠'), null)
  await put('엠', await day("- interval '1 month'")); assert.equal((await mem('엠')).kind, 'month')
  await put('엠', await day('- 100')); assert.equal((await mem('엠')).kind, 'day'); await put('엠', await day("- interval '2 years'")); assert.deepEqual([(await mem('엠')).kind, (await mem('엠')).n], ['year', 2])
  // 연결하면 만난 날 이후만
  const cid = val(await as('엠', 'select create_couple()')); await sys('insert into couple_members (couple_id, user_id) values ($1, $2)', [cid, U['엔']]); await sys("update couples set status = 'active', rep_id = $2 where id = $1", [cid, U['엠']])
  await as('엠', 'update couples set since = $1 where id = $2', [await day('- 120'), cid]); assert.equal((await mem('엠')).kind, 'day'); assert.equal((await mem('엔')).kind, 'day')
  await as('엔', 'update couples set wed = $1 where id = $2', ['2027-05-01', cid]); await fails(as('엔', "update couples set wed = '1900-01-01' where id = $1", [cid]), /check/); await as('오', "update couples set wed = '2030-01-01' where id = $1", [cid]); assert.equal(val(await sys('select wed::text from couples where id = $1', [cid])), '2027-05-01')
  await fails(as('엔', "update couples set status = 'ended' where id = $1", [cid]), /permission/)
  await sys("update couples set status = 'ended', ended_at = now() where id = $1", [cid]); await sys('update couple_members set left_at = now() where couple_id = $1', [cid]); assert.equal(await mem('엠'), null)
  // 회원 찾기
  const find = async (k, q = '') => val(await as(k, 'select find_members($1)', [q])).map(m => m.nickname)
  assert.deepEqual(await find('오', '피_회'), []); await put('피', '2026-01-05', true); assert.deepEqual(await find('오', '피_회'), ['피_회원']); assert.ok((await find('오')).includes('피_회원')); assert.deepEqual(await find('오', '%_없음'), []); assert.deepEqual(await find('피', '피_회'), [])
  await as('오', 'select follow($1, true)', [U['피']]); assert.ok(!(await find('오')).includes('피_회원')); assert.deepEqual(await find('오', '피_회'), ['피_회원'])
  await sys('update profiles set look_hidden = true where id = $1', [U['피']]); assert.deepEqual(await find('오', '피_회'), []); await sys('update profiles set look_hidden = false where id = $1', [U['피']]); await as('피', 'insert into blocks (user_id, blocked_id) values ($1, $2)', [U['피'], U['오']]).catch(() => sys('insert into blocks (user_id, blocked_id) values ($1, $2)', [U['피'], U['오']])); assert.deepEqual(await find('오', '피_회'), [])
  await fails(as(null, "select find_members('a')"), /permission|not_signed/)
  // 별점
  const [r] = await sys('select place_id, count(*) from reviews where not (waiting or down or hidden) and place_id in (select id from places where is_public) group by 1 limit 1'), st = val(await as('오', 'select place_stars($1)', [[r.place_id]])); assert.equal(+st[r.place_id][0], +val(await as('오', 'select place_reviews($1)', [r.place_id])).average)
  // 알림 시점
  assert.deepEqual(val(await as('오', 'select my_push()')).prefs.days_at, [7, 1, 0]); await as('오', "select set_days_at('{0,3}')"); assert.deepEqual(val(await as('오', 'select my_push()')).prefs.days_at, [3, 0]); await fails(as('오', "select set_days_at('{}')"), /not_found/); await fails(as('오', "select set_days_at('{5}')"), /not_found/)
})

test('콕 찌르기, 목표 날짜, 장소 특징, 내려받기, 용량과 오류', async () => {
  const ks = ['큐', '알', '에스']
  for (const [i, k] of ks.entries()) { U[k] = `00000000-0000-4000-8000-00000000290${i}`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  const solo = val(await as('큐', "select save_todo('혼자 할 일')")); await fails(as('큐', 'select nudge($1)', [solo]), /not_connected/)
  const cid = val(await as('큐', 'select create_couple()')); await sys('insert into couple_members (couple_id, user_id) values ($1, $2)', [cid, U['알']]); await sys("update couples set status = 'active', rep_id = $2 where id = $1", [cid, U['큐']])
  const t = val(await as('큐', "select save_todo('캠핑')")), goals = async k => val(await as(k, 'select our_goals()')), al = async (k, kind) => val(await as(k, 'select alerts()')).list.filter(a => a.kind === kind)
  // 목표 날짜
  await as('큐', "select set_goal($1, '2099-01-01')", [t]); await as('큐', "select set_goal($1, '2098-01-01')", [solo]); assert.deepEqual((await goals('알')).map(g => [g.title, g.day, g.done]), [['캠핑', '2099-01-01', false]]); assert.equal((await goals('큐')).length, 2); assert.equal((await goals('에스')).length, 0)
  await as('알', "select set_goal($1, '2099-02-02')", [t]); assert.deepEqual((await goals('큐')).map(g => g.day), ['2098-01-01', '2099-02-02']); await fails(as('큐', "select set_goal($1, '2020-01-01')", [t]), /goal_past/); await fails(as('에스', "select set_goal($1, '2099-01-01')", [t]), /not_found/); await fails(as('알', "select set_goal($1, '2099-01-01')", [solo]), /not_found/)
  // 찌르기
  await as('큐', 'select nudge($1)', [t]); assert.deepEqual((await al('알', 'nudge')).map(a => [a.who, a.title, a.ref]), [['큐', '캠핑', t]]); assert.equal((await al('큐', 'nudge')).length, 0); assert.equal((await al('에스', 'nudge')).length, 0)
  await fails(as('큐', 'select nudge($1)', [t]), /nudged/); await fails(as('에스', 'select nudge($1)', [t]), /not_connected/); await fails(as('큐', 'select nudge($1)', [solo]), /not_found/)
  await as('큐', "select check_todo($1, '2026-01-01')", [t]); await fails(as('알', 'select nudge($1)', [t]), /nudge_done/); await as('알', "select check_todo($1, '2026-01-01')", [t]); assert.equal((await goals('큐')).find(g => g.id === t).done, true)
  for (let i = 0; i < 9; i++) await as('큐', 'select nudge($1)', [val(await as('큐', `select save_todo('일 ${i}')`))]); await fails(as('큐', 'select nudge($1)', [val(await as('큐', "select save_todo('더')"))]), /nudge_limit/)
  await as('큐', 'select set_goal($1, null)', [t]); assert.equal((await goals('알')).length, 0)
  // 장소 특징
  const [p] = await sys("select id from places where is_public and status = 'open' limit 1"), facts = async k => val(await as(k, 'select facts_of($1)', [[p.id]]))[p.id]
  await as('큐', "select set_facts($1, 'in', 2, true, null)", [p.id]); await as('알', "select set_facts($1, 'out', 2, true, false)", [p.id]); await as('에스', "select set_facts($1, 'in', null, null, null)", [p.id]); const f = await facts('에스'); assert.deepEqual([f.room, f.price, f.park, f.pet, f.n], ['in', 2, true, false, 3])
  await as('에스', 'select set_facts($1)', [p.id]); assert.equal((await facts('큐')).n, 2); await fails(as('큐', "select set_facts($1, 'moon')", [p.id]), /check/)
  const [hid] = await sys("insert into places (source, name, category, lat, lng, is_public, created_by) select 'member', '비밀', (select key from place_kinds where shown and not timed limit 1), 37.1, 127.1, false, $1::uuid returning id", [U['큐']]); await fails(as('에스', "select set_facts($1, 'in')", [hid.id]), /not_found/); await as('큐', "select set_facts($1, 'in')", [hid.id]); assert.deepEqual(val(await as('에스', 'select facts_of($1)', [[hid.id]])), {})
  // 내려받기: 상대방이 쓴 글은 없다
  await as('알', "select save_post('알의 글', $1, '2026-01-01', false)", [[`${U['알']}/${crypto.randomUUID()}.jpg`]]); await as('큐', "select save_post('큐의 글', $1, '2026-01-01', false)", [[`${U['큐']}/${crypto.randomUUID()}.jpg`]]); const ex = val(await as('큐', 'select export_mine()')); assert.deepEqual(ex.posts.map(x => x.body), ['큐의 글']); assert.ok(ex.todos.some(x => x.title === '캠핑' && x.day === '2026-01-01')); assert.ok(!JSON.stringify(val(await as('에스', 'select export_mine()'))).includes('캠핑'))
  // 운영자
  for (const q of ['admin_space()', 'admin_errors()', 'clear_error()']) await fails(as('에스', `select ${q}`), /not_found/)
  await as('에스', "select log_error('망가짐', '/map', 'x', '아이폰')"); await as('알', "select log_error('망가짐', '/map')"); await sys('insert into private.admins (user_id) values ($1)', [U['큐']]); const e = val(await as('큐', 'select admin_errors()')).filter(x => x.message === '망가짐'); assert.deepEqual(e.map(x => x.n), [2]); assert.equal(JSON.stringify(e).includes(U['에스']), false)
  for (let i = 0; i < 40; i++) await as('에스', 'select log_error($1, $2)', [`다른 ${i}`, '/']); assert.ok(val(await as('큐', 'select admin_errors()')).length <= 31); await as('큐', 'select clear_error()'); assert.equal(val(await as('큐', 'select admin_errors()')).length, 0)
  await sys("insert into storage.objects (bucket_id, name, metadata) values ('photos', 'big', '{\"size\": 966367641}')"); assert.equal((await al('큐', 'space'))[0].n, 90); assert.equal((await al('에스', 'space')).length, 0); assert.equal(+val(await as('큐', 'select admin_space()')).photos, 966367641)
  await fails(as('큐', 'select private.space()'), /permission/); await fails(as('큐', 'select * from private.nudges'), /permission/)
})

test('공개 범위, 지금 우리는, 장소 순위, 광고, 코스 예산, 팝업 제보, 깃발', async () => {
  const ks = ['티', '유', '브이', '더블']
  for (const [i, k] of ks.entries()) { U[k] = `00000000-0000-4000-8000-00000000300${i}`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  const kind = val(await sys('select key from place_kinds where shown and not timed order by sort limit 1')), put = async (n, addr) => (await sys("insert into places (source, source_id, name, category, address, sido, lat, lng, is_public) values ('open', $1, $1, $2, $3, $4, 33.4, 126.5, true) returning id", [n, kind, addr, addr.split(' ')[0]]))[0].id
  const p1 = await put('순위일', '제주 서귀포시 1'), p2 = await put('순위이', '제주 제주시 2'), post = async (k, place, o = {}) => { await as(k, 'select save_post($1, $2, $3, $4, $5, sponsored => $6, videos => $7, fans => $8)', ['글', [`${U[k]}/${crypto.randomUUID()}.jpg`], '2026-01-05', o.open ?? true, place, !!o.ad, o.video ? ['abcdefghijk'] : [], !!o.fans]); return val(await sys('select id from posts where author_id = $1 order by created_at desc limit 1', [U[k]])) }
  const ranks = async (k, kd = kind) => val(await as(k, "select place_ranks($1, '제주')", [kd])).map(r => [r.name, r.rank, r.teams, r.likes])
  await post('티', p2); await post('티', p2); const a = await post('유', p1); await post('브이', p1); assert.deepEqual(await ranks('더블'), [['순위일', 1, 2, 0], ['순위이', 2, 1, 0]]); await post('티', p1, { open: false }); await post('더블', p1, { fans: true }); assert.equal((await ranks('더블'))[0][2], 2)
  await as('더블', 'select like_post($1, true)', [a]); assert.equal((await ranks('더블'))[0][3], 1); assert.equal((await ranks('더블', '')).length, 2); assert.equal(val(await as('더블', "select place_ranks($1, '부산')", [kind])).some(r => r.name === '순위일'), false)
  // 공개 범위
  const sees = async k => val(await as(k, "select feed('member', null, 20, $1)", [U['유']])).length, mem = async (k, w = '유') => val(await as(k, 'select member($1)', [U[w]]))
  assert.equal(await sees('더블'), 1); await as('유', "select set_open('posts', 'fans')"); assert.equal(await sees('더블'), 0); assert.equal((await mem('더블')).closed, true); assert.equal((await ranks('더블'))[0][2], 1); await as('더블', 'select follow($1, true)', [U['유']]); assert.equal(await sees('더블'), 1)
  await as('유', "select set_open('posts', 'none')"); assert.equal(await sees('더블'), 0); assert.equal(await sees('유'), 1); await as('유', "select set_open('posts', 'all')"); await fails(as('유', "select set_open('posts', 'x')"), /not_found/)
  assert.equal((await mem('더블')).map, false); await fails(as('더블', 'select member_map($1)', [U['유']]), /not_found/); await as('유', "select set_open('map', 'all')"); const mp = val(await as('더블', 'select member_map($1)', [U['유']])); assert.deepEqual(mp, [{ town: '제주 서귀포시', n: 1 }])
  // 연결하면 둘 중 좁은 쪽
  const cid = val(await as('유', 'select create_couple()')); await sys('insert into couple_members (couple_id, user_id) values ($1, $2)', [cid, U['브이']]); await sys("update couples set status = 'active', rep_id = $2 where id = $1", [cid, U['유']]); assert.equal((await mem('더블')).map, false); await as('브이', "select set_open('map', 'all')"); assert.equal((await mem('더블')).map, true); assert.equal(val(await as('유', 'select my_open()')).partner.map, 'all')
  // 지금 우리는
  await as('유', "select set_about(array['신혼부부'], array['서울 성동구'], false)"); assert.equal((await mem('더블')).about, null); assert.deepEqual(val(await as('브이', 'select my_about()')).towns, ['서울 성동구']); await as('브이', "select set_about(array['신혼부부'], array['서울 성동구'], true)"); assert.equal((await mem('더블')).about, null)
  await sys("update couples set shown = true, name = '유브이네' where id = $1", [cid]); assert.deepEqual((await mem('더블')).about.types, ['신혼부부']); await fails(as('유', "select set_about(array['a','b'], '{}', true)"), /bad_about/); await fails(as('유', "select set_about('{}', array['서울 성동구 연무장길 12'], true)"), /bad_about/)
  // 광고, 영상
  const ad = await post('더블', p2, { ad: true, video: true }); const v = val(await as('티', 'select video_feed()')); assert.equal(v.find(x => x.id === ad).ad, true); await as('티', "select report_content('post', $1, 'ad')", [ad]); assert.equal(val(await as('티', 'select video_feed()')).some(x => x.id === ad), false)
  // 코스
  const c = async (cost, vibes) => { const id = val(await as('더블', "select save_course('코스', $1, null)", [[p1, p2]])); const cc = typeof id === 'string' ? id : val(await sys('select id from courses where owner_id = $1 order by created_at desc limit 1', [U['더블']])); await as('더블', 'select set_course_info($1, $2, $3)', [cc, cost, vibes]); await sys("update courses set is_public = true, shared_by = owner_id, shared_at = now(), done_on = '2026-01-05' where id = $1", [cc]); return cc }
  const c1 = await c(9, ['실내']), c2 = await c(2, ['야외', '가성비']), list = async (...x) => val(await as('티', 'select public_courses(sort => $1, region => $2, vibe => $3)', x)).map(q => q.id); assert.deepEqual((await list('cheap', '제주', '')).slice(0, 2), [c2, c1]); assert.deepEqual(await list('hot', '제주', '실내'), [c1]); await fails(as('티', 'select set_course_info($1, 1)', [c1]), /not_found/); await fails(as('더블', 'select set_course_info($1, 900)', [c1]), /bad_info/)
  // 팝업 날짜
  const [pop] = await sys("insert into places (source, source_id, name, category, lat, lng, is_public, ends_on) values ('open', 'pop30', '팝업', $1, 37, 127, true, current_date + 5) returning id, ends_on::text e", [kind]), d = val(await sys("select (current_date + 20)::text")); await as('티', 'select report_dates($1, $2)', [pop.id, d]); await as('더블', 'select report_dates($1, $2)', [pop.id, d]); await fails(as('티', 'select report_dates($1, $2)', [pop.id, pop.e]), /bad_ends/); await fails(as('티', 'select report_dates($1, $2)', [p1, d]), /not_found/)
  await sys('insert into private.admins (user_id) values ($1)', [U['브이']]); const rp = val(await as('브이', 'select admin_place_reports()')).find(r => r.place === pop.id); assert.deepEqual([rp.kind, rp.n, rp.ends], ['dates', 2, d]); await as('브이', "select answer_place_report($1, 'dates', 'dates')", [pop.id]); assert.equal(val(await sys('select ends_on::text from places where id = $1', [pop.id])), d)
  await as('유', 'select set_mark(2)'); assert.equal(val(await as('유', 'select my_mark()')), 2); await fails(as('유', 'select set_mark(9)'), /check/); await as('유', "update couples set main_day = 'wed' where id = $1", [cid]); await fails(as('유', "update couples set main_day = 'x' where id = $1", [cid]), /check/)
})

test('데이트 일정: 둘이 함께 쓰고, 정한 때 한 번만 알린다. 글은 정한 날에 저절로 공개된다', async () => {
  const ks = ['일정가', '일정나', '일정다']
  for (const [i, k] of ks.entries()) { U[k] = `00000000-0000-4000-8000-00000000310${i}`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  const cid = val(await as('일정가', 'select create_couple()')); await sys('insert into couple_members (couple_id, user_id) values ($1, $2)', [cid, U['일정나']]); await sys("update couples set status = 'active', rep_id = $2 where id = $1", [cid, U['일정가']])
  const plans = async k => val(await as(k, 'select our_plans()')), al = async (k, ...kinds) => val(await as(k, 'select alerts()')).list.filter(x => kinds.includes(x.kind)), kr = x => sys(`select to_char(now() at time zone 'Asia/Seoul' + interval '${x}', 'YYYY-MM-DD') d, to_char(now() at time zone 'Asia/Seoul' + interval '${x}', 'HH24:MI') t`).then(r => r[0])
  const w = await kr('59 minutes'), id = val(await as('일정가', "select save_plan('  성수   데이트 ', $1, $2, null, '우산', array[1440, 60, 30, 0, 7])", [w.d, w.t]))
  const [p] = await plans('일정나'); assert.deepEqual([p.title, p.day, p.at, p.memo, p.remind, p.mine, p.who], ['성수 데이트', w.d, w.t, '우산', [1440, 60, 30], false, '일정가']); assert.equal((await plans('일정다')).length, 0)
  assert.equal((await al('일정나', 'plan_new')).length, 1); assert.equal((await al('일정가', 'plan_new')).length, 0)
  // 저장하기 전에 지난 알림은 보내지 않고, 때가 되면 한 번만 보낸다
  await sys('select private.tick()'); assert.equal((await al('일정가', 'plan')).length, 0)
  await sys("update private.plans set saved_at = now() - interval '1 day', created_at = now() - interval '1 day' where id = $1", [id]); await sys('select private.tick()'); await sys('select private.tick()')
  for (const k of ['일정가', '일정나']) { const l = await al(k, 'plan'); assert.deepEqual(l.map(x => x.n), [60]); assert.match(l[0].title, /^성수 데이트 · 오[전후] \d+:\d\d$/) } assert.equal((await al('일정다', 'plan')).length, 0)
  // 휴대폰으로도 간다. '일정과 다가오는 날'을 끄면 가지 않는다.
  await sys("insert into private.push_config (public_key, private_key, site) values ('k', 'p', 'https://x') on conflict do nothing"); for (const k of ['일정가', '일정나']) await sys("insert into private.push_subs (user_id, endpoint, p256dh, auth, pushed_at) values ($1, $2, 'p', 'a', now() - interval '1 hour')", [U[k], 'https://fcm.googleapis.com/' + k])
  await sys("delete from private.push_subs where user_id <> all ($1)", [[U['일정가'], U['일정나']]]); await as('일정나', "select set_push('days', false)"); await sys('delete from private.plan_sent'); assert.equal(val(await sys('select private.send_push()')), 2); assert.equal((await al('일정가', 'plan')).length, 1)
  await sys("update private.push_subs set pushed_at = now() - interval '1 hour'"); for (const g of ['us', 'news', 'social']) await as('일정나', 'select set_push($1, false)', [g]); await sys("select nextval('private.push_seq')"); assert.equal(val(await sys('select private.send_push()')), 1)
  // 상대방이 시간을 바꾸면 다시 센다
  const w2 = await kr('5 hours'); await as('일정나', 'select save_plan($1, $2, $3, plan => $4, remind => array[180])', ['성수', w2.d, w2.t, id]); assert.equal((await al('일정가', 'plan')).length, 0); assert.equal((await al('일정가', 'plan_edit')).length, 1)
  await fails(as('일정다', 'select save_plan($1, $2, plan => $3)', ['x', w2.d, id]), /not_found/); await fails(as('일정다', 'select delete_plan($1)', [id]), /not_found/); await fails(as('일정가', "select save_plan(' ', $1)", [w2.d]), /empty_plan/); await fails(as('일정가', "select save_plan('x', '2020-01-01')"), /plan_past/); await fails(as('일정가', 'select * from private.plans'), /permission/); await fails(as('일정가', 'select private.tick()'), /permission/)
  await as('일정나', 'select delete_plan($1)', [id]); assert.equal((await plans('일정가')).length, 0); assert.equal((await al('일정가', 'plan_off')).length, 1); assert.equal((await al('일정나', 'plan_off')).length, 0)
  // 혼자 쓰는 일정
  const t = await kr('3 days'), solo = val(await as('일정다', "select save_plan('혼자', $1, remind => array[1440, 0, 60])", [t.d])); assert.deepEqual((await plans('일정다'))[0].remind, [1440, 0]); for (const [at, n] of [["- 1 + time '09:01'", 1440], ["+ time '08:59'", null], ["+ time '09:00'", 0], ["+ 1 + time '10:05'", -1]]) { await sys(`select private.tick($1::date ${at})`, [t.d]); const l = await al('일정다', 'plan', 'plan_done'); assert.equal(l.some(x => x.n === n), n !== null); if (n === null) assert.equal(l.length, 1) } assert.equal((await al('일정다', 'plan_done')).length, 1)
  // 하루에 여러 개여도 다녀온 다음 날 알림은 하나다
  await sys("delete from private.plan_sent"); const two = val(await as('일정다', "select save_plan('둘째', $1, '15:00')", [t.d])); await sys("select private.tick($1::date + 1 + time '10:05')", [t.d]); assert.equal((await al('일정다', 'plan_done')).length, 1); await as('일정다', 'select delete_plan($1)', [two])
  await as('일정다', 'select delete_plan($1)', [solo]); assert.equal(+val(await sys('select count(*) from private.plans where id = $1', [solo])), 0)
  // 자동 공개: 그날까지 남에게 보이지 않고, 서브의 글은 그날 대표자에게 승인을 묻는다
  const soon = (await kr('7 days')).d, put = (k, on) => as(k, "select save_post('나중', $1, '2026-01-05', true, open_on => $2)", [[`${U[k]}/${crypto.randomUUID()}.jpg`], on]).then(val), mine = async k => (await sys('select id, is_public, waiting, open_on::text o from posts where author_id = $1 order by created_at desc limit 1', [U[k]]))[0], sees = async k => val(await as(k, "select feed('member', null, 20, $1)", [U['일정가']])).length
  assert.equal(await put('일정가', soon), 'later'); assert.equal(await put('일정나', soon), 'later'); assert.equal(await sees('일정다'), 0); assert.equal(val(await as('일정나', "select feed('us')"))[0].open_on, soon)
  await sys('select private.tick()'); assert.equal((await mine('일정가')).is_public, false)
  await sys("select private.tick($1::date + time '09:59')", [soon]); assert.equal((await mine('일정가')).is_public, false); await sys("select private.tick($1::date + time '10:00')", [soon])
  { const a = await mine('일정가'), b = await mine('일정나'); assert.deepEqual([a.is_public, a.waiting, a.o, b.is_public, b.waiting], [true, false, null, true, true]); assert.equal(await sees('일정다'), 1); assert.equal((await al('일정나', 'opened')).length, 1); assert.equal((await al('일정가', 'wait')).length, 1); assert.equal((await al('일정나', 'partner_post')).length, 0) }
  assert.equal(await put('일정가', '2026-01-06'), 'saved'); assert.equal((await mine('일정가')).is_public, true); await fails(put('일정가', '2099-01-01'), /bad_open_day/)
  // 그날 코스 자동 공개
  const cat = val(await sys('select key from place_kinds where shown and not timed order by sort limit 1')), pub = async n => (await sys("insert into places (source, source_id, name, category, address, lat, lng, is_public) values ('open', $1, $1, $2, '인천 남동구', 37.45, 126.7, true) returning id", [n, cat]))[0].id, q1 = await pub('일정곳1'), q2 = await pub('일정곳2'), hid = val(await as('일정가', "select register_place('인천 CGV', $1, 37.4517, 126.7019, address => '인천광역시 남동구 예술로 198')", [cat])), d = (await kr('1 day')).d
  const plan = (k, t, at, pl) => as(k, 'select save_plan($1, $2, $3, $4)', [t, d, at, pl]).then(val); await plan('일정가', '저녁', '18:00', q2); await plan('일정나', '영화', '14:00', hid); await plan('일정가', '아침', '10:00', q1); await plan('일정가', '또', '20:00', q1)
  assert.equal((await plans('일정나')).find(x => x.title === '영화').place.open, false)
  await fails(as('일정나', 'select set_share($1, 7, $2)', [d, ' ']), /share_title/); await fails(as('일정나', "select set_share('2026-01-01', 7, 'x')"), /share_past/); await fails(as('일정다', "select set_share($1, 7, 'x')", [d]), /not_found/); await as('일정나', "select set_share($1, 7, '인천 하루')", [d])
  const share = async k => val(await as(k, 'select our_shares()')), on = n => sys("select private.tick($1::date + $2::int + time '10:01')", [d, n]); assert.deepEqual((await share('일정가')).map(x => [x.after, x.state]), [[7, 'wait']]); assert.equal((await share('일정다')).length, 0)
  await on(5); assert.equal((await al('일정가', 'share_soon')).length, 0); await on(6); assert.equal((await al('일정가', 'share_soon')).length, 1); assert.equal((await share('일정가'))[0].state, 'wait'); await on(7); await on(7)
  const [h] = await share('일정가'), got = (await sys('select is_public, waiting, title from courses where id = $1', [h.course]))[0]; assert.equal(h.state, 'done'); assert.deepEqual(got, { is_public: true, waiting: true, title: '인천 하루' }); assert.deepEqual((await sys('select place_id from course_stops where course_id = $1 order by position', [h.course])).map(x => x.place_id), [q1, q2])
  assert.equal((await al('일정가', 'course_wait')).length, 1); await as('일정가', 'select answer_course($1, true)', [h.course]); assert.equal((await al('일정나', 'share_open')).length, 1); const seenBy = val(await as('일정다', 'select public_courses()')).find(x => x.id === h.course); assert.ok(seenBy); assert.ok(!JSON.stringify(seenBy).includes(d) && !JSON.stringify(seenBy).includes('CGV')); await fails(as('일정가', "select set_share($1, 7, 'x')", [d]), /share_done/)
  // 장소가 모자라면 공개하지 않고, 일정을 옮기면 예약도 따라간다
  const d2 = (await kr('2 days')).d, d3 = (await kr('4 days')).d, one = val(await as('일정다', "select save_plan('하나', $1, null, $2)", [d2, q1])); await as('일정다', "select set_share($1, 3, '짧음')", [d2]); await as('일정다', "select save_plan('하나', $1, null, $2, plan => $3)", [d3, q1, one]); assert.equal((await share('일정다'))[0].day, d3); await sys("select private.tick($1::date + 3 + time '10:01')", [d3]); assert.equal((await share('일정다'))[0].state, 'short'); assert.equal((await al('일정다', 'share_short')).length, 1); await as('일정다', 'select set_share($1, null)', [d3]); assert.equal((await share('일정다')).length, 0)
  await plan('일정가', '새', null, q1); await sys("delete from private.day_shares"); await as('일정가', "select set_share($1, 30, '곧')", [d])
  // 연결을 끊으면 예약도 풀린다
  await put('일정가', soon); await sys("update couples set status = 'ended' where id = $1", [cid]); assert.deepEqual([(await mine('일정가')).is_public, (await mine('일정가')).o], [false, null]); assert.equal(+val(await sys('select count(*) from private.day_shares where couple_id = $1', [cid])), 0)
})

test('커뮤니티: 투표와 댓글, 익명은 상대방에게도 새지 않는다', async () => {
  const ks = ['톡가', '톡나', '톡다', '톡라', '톡마']
  for (const [i, k] of ks.entries()) { U[k] = `00000000-0000-4000-8000-00000000330${i}`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  const cid = val(await as('톡가', 'select create_couple()')); await sys('insert into couple_members (couple_id, user_id) values ($1, $2)', [cid, U['톡나']]); await sys("update couples set status = 'active', rep_id = $2 where id = $1", [cid, U['톡가']])
  const list = async (k, a = '') => val(await as(k, `select talks(${a})`)), one = async (k, i) => (await list(k, `one => '${i}'`))[0], al = async (k, ...kinds) => val(await as(k, 'select alerts()')).list.filter(x => kinds.includes(x.kind)), leak = (x, k) => JSON.stringify(x).includes(U[k]) || JSON.stringify(x).includes(k)
  const gift = val(await as('톡가', "select save_talk('gift', ' 100일 선물  뭐가 좋을까요? ', '고민이에요', true, array['반지', '향수', '', '편지'], 3)")), open = val(await as('톡가', "select save_talk('free', '이름 밝힌 글')"))
  const g = await one('톡나', gift); assert.deepEqual([g.title, g.options, g.author, g.anon, g.mine, g.counts, g.votes, g.my], ['100일 선물 뭐가 좋을까요?', ['반지', '향수', '편지'], null, true, false, null, 0, null]); assert.ok(!leak(g, '톡가')); assert.equal((await one('톡나', open)).author.nickname, '톡가'); assert.equal((await one('톡가', gift)).mine, true)
  // 투표: 고르기 전에는 결과가 없고, 바꾸고 취소할 수 있다
  await as('톡나', 'select vote_talk($1, 1)', [gift]); await as('톡다', 'select vote_talk($1, 2)', [gift]); await as('톡나', 'select vote_talk($1, 2)', [gift]); assert.deepEqual([(await one('톡나', gift)).counts, (await one('톡나', gift)).my, (await one('톡라', gift)).counts, (await one('톡라', gift)).votes], [[0, 2, 0], 2, null, 2]); await as('톡나', 'select vote_talk($1, 2)', [gift]); assert.equal((await one('톡나', gift)).my, null)
  await fails(as('톡나', 'select vote_talk($1, 4)', [gift]), /not_found/); await fails(as('톡나', 'select vote_talk($1, 1)', [open]), /not_found/)
  for (const [q, e] of [["'gift', 'x'", /talk_title/], ["'gift', '하나만', '', false, array['반지']", /talk_options/], ["'gift', '겹침', '', false, array['반지', '반지']", /talk_options/], ["'x', '주제'", /not_found/]]) await fails(as('톡나', `select save_talk(${q})`), e)
  // 익명 댓글
  const note = (k, b, anon, to = null) => as(k, 'select add_talk_note($1, $2, $3, $4)', [gift, b, anon, to]).then(val); const n1 = await note('톡나', '반지요', true); await note('톡다', '편지요', true); await note('톡나', '또 저예요', true); await note('톡가', '고마워요', true, n1); await note('톡라', '저는 향수', false)
  const notes = val(await as('톡마', 'select talk_notes($1)', [gift])); assert.deepEqual(notes.map(x => [x.name, x.writer]), [['익명 1', false], ['익명 2', false], ['익명 1', false], ['글쓴이', true], ['톡라', false]]); for (const k of ['톡가', '톡나', '톡다']) assert.ok(!leak(notes, k)); assert.ok(notes.every(x => !x.mine)); assert.equal(notes[3].reply_to, n1)
  assert.deepEqual((await al('톡가', 'talk_note')).map(x => [x.who, x.n, x.title]), [['톡라', 4, '100일 선물 뭐가 좋을까요?']]); assert.deepEqual((await al('톡나', 'talk_reply')).map(x => [x.who, x.title]), [['글쓴이', '고마워요']])
  // 상대방도 남처럼 신고하고 가릴 수 있어서, 상대방 글인지 알 수 없다. 익명 가리기는 차단 목록에 이름이 뜨지 않는다
  await as('톡나', "select block_author('talk', $1)", [gift]); assert.equal(await one('톡나', gift), undefined); assert.equal((await one('톡나', open)).title, '이름 밝힌 글'); assert.equal((await as('톡나', 'select * from my_blocks()')).length, 0); assert.equal(val(await as('톡나', 'select my_mutes()')), 1); await as('톡나', 'select clear_mutes()'); assert.ok(await one('톡나', gift))
  await fails(as('톡나', "select block_author('talk', $1)", [open]), /block_partner/); await fails(as('톡가', "select report_content('talk', $1, 'spam')", [gift]), /not_found/)
  // 이름으로 차단하면 이름 밝힌 글만 사라지고, 익명 글은 그대로라 누군지 알 수 없다
  await as('톡다', "select block_author('talk', $1)", [open]); assert.equal(await one('톡다', open), undefined); assert.ok(await one('톡다', gift)); assert.equal((await as('톡다', 'select * from my_blocks()')).length, 1)
  // 신고 세 번이면 가려지고 운영자만 쓴 사람을 본다
  for (const k of ['톡나', '톡라', '톡마']) await as(k, "select report_content('talk_note', $1, 'abuse')", [n1]).catch(e => { if (k !== '톡나') throw e }); await as('톡다', "select report_content('talk_note', $1, 'abuse')", [n1]); assert.ok(!val(await as('톡가', 'select talk_notes($1)', [gift])).some(x => x.id === n1))
  await sys('insert into private.admins (user_id) values ($1) on conflict do nothing', [U['톡마']]); const r = val(await as('톡마', 'select admin_reports()')).find(x => x.item === n1); assert.deepEqual([r.nickname, r.view.where, r.view.hidden], ['톡나', '익명', true]); await as('톡마', "select answer_report('talk_note', $1, false)", [n1]); assert.ok(val(await as('톡가', 'select talk_notes($1)', [gift])).some(x => x.id === n1)); await fails(as('톡라', 'select admin_reports()'), /not_found/)
  // 투표가 끝나면 결과가 보이고 글쓴이에게 알린다
  await sys("update private.talks set ends_at = now() - interval '1 minute' where id = $1", [gift]); await sys('select private.tick()'); assert.deepEqual((await al('톡가', 'talk_end')).map(x => x.n), [1]); assert.deepEqual((await one('톡라', gift)).counts, [0, 1, 0]); await fails(as('톡라', 'select vote_talk($1, 1)', [gift]), /talk_ended/)
  assert.equal((await list('톡마', "'hot'"))[0].id, gift); assert.equal((await list('톡마', "'new', 'free'")).length, 1); assert.equal((await list('톡가', "'mine'")).length, 2)
  await fails(as('톡나', 'select delete_talk($1)', [gift]), /not_found/); await fails(as('톡나', 'select * from private.talks'), /permission/); await sys("insert into private.suspensions (user_id, until, reason) values ($1, now() + interval '1 day', 'x')", [U['톡라']]); await fails(as('톡라', "select save_talk('free', '정지 중')"), /suspended/)
  await as('톡가', 'select delete_talk($1)', [gift]); assert.equal(+val(await sys('select count(*) from private.talk_notes')), 0)
})

test('메모장: 둘이 함께 쓰고, 나만 보기는 새지 않는다', async () => {
  for (const [i, k] of ['메모가', '메모나', '메모다'].entries()) { U[k] = `00000000-0000-4000-8000-00000000350${i}`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  const before = val(await as('메모가', "select save_memo('연결 전 메모')")), cid = val(await as('메모가', 'select create_couple()')); await sys('insert into couple_members (couple_id, user_id) values ($1, $2)', [cid, U['메모나']]); await sys("update couples set status = 'active', rep_id = $2 where id = $1", [cid, U['메모가']])
  const list = async k => val(await as(k, 'select our_memos()')), one = async (k, id) => (await list(k)).find(m => m.id === id)
  const id = val(await as('메모가', "select save_memo(E' 여권\\n충전기\\n\\n잠옷 ', true)")), solo = val(await as('메모가', "select save_memo('깜짝 선물', shared => false)"))
  assert.deepEqual((await list('메모나')).map(m => m.id), [id]); assert.equal((await list('메모가')).length, 3); assert.equal((await list('메모다')).length, 0); assert.equal((await one('메모가', before)).shared, false)
  // 서로 다른 줄을 채워도 둘 다 남는다
  await as('메모가', "select tick_memo($1, 1, '여권', true)", [id]); await as('메모나', "select tick_memo($1, 4, '잠옷', true)", [id]); let m = await one('메모나', id); assert.equal(m.body, '✓ 여권\n충전기\n\n✓ 잠옷'); assert.equal(m.ver, 3)
  await fails(as('메모나', "select tick_memo($1, 2, '여권', true)", [id]), /memo_changed/); await fails(as('메모다', "select tick_memo($1, 1, '여권', true)", [id]), /not_found/)
  // 그사이 바뀌면 덮어쓰지 않는다
  await as('메모나', "select save_memo('바다', memo => $1, ver => 3)", [id]); await fails(as('메모가', "select save_memo('산', memo => $1, ver => 3)", [id]), /memo_changed/); assert.equal((await one('메모가', id)).who, '메모나')
  await fails(as('메모나', "select save_memo('내 것', memo => $1, ver => 4, shared => false)", [id]), /memo_owner/); await fails(as('메모나', "select save_memo('x', memo => $1, ver => 1)", [solo]), /not_found/); await fails(as('메모나', 'select delete_memo($1)', [solo]), /not_found/); await fails(as('메모나', 'select pin_memo($1, true)', [solo]), /not_found/)
  await fails(as('메모가', "select save_memo('  ')"), /empty_memo/); await fails(as('메모가', "select save_memo(repeat('가', 2401))"), /memo_long/); await fails(as('메모가', 'select * from private.memos'), /permission/)
  // 제목, 한 줄씩 더하고 지우고 되돌리기
  await as('메모가', "select save_memo('바다', memo => $1, ver => 4, title => ' 여행  준비 ', checklist => true)", [id]); assert.equal((await one('메모나', id)).title, '여행 준비'); await as('메모나', "select add_memo_line($1, ' 수영복 ')", [id]); await as('메모가', "select add_memo_line($1, '모자')", [id]); await as('메모가', "select tick_memo($1, 2, '수영복', true)", [id])
  assert.equal((await one('메모가', id)).body, '바다\n✓ 수영복\n모자'); await as('메모나', "select drop_memo_line($1, 2, '수영복')", [id]); assert.equal((await one('메모가', id)).body, '바다\n모자'); await fails(as('메모가', "select drop_memo_line($1, 2, '수영복')", [id]), /memo_changed/); await as('메모나', "select add_memo_line($1, '수영복', 2, true)", [id]); assert.equal((await one('메모가', id)).body, '바다\n✓ 수영복\n모자')
  for (const x of ['바다', '수영복', '모자']) await as('메모가', 'select drop_memo_line($1, 1, $2)', [id, x]); assert.equal((await one('메모가', id)).body, ''); await as('메모가', "select add_memo_line($1, '새로')", [id]); assert.equal((await one('메모가', id)).body, '새로')
  await as('메모가', "select save_memo('이전 화면', memo => $1, ver => $2)", [id, (await one('메모가', id)).ver]); assert.equal((await one('메모가', id)).title, '여행 준비'); await fails(as('메모다', "select add_memo_line($1, 'x')", [id]), /not_found/); await fails(as('메모나', "select drop_memo_line($1, 1, '깜짝 선물')", [solo]), /not_found/); await fails(as('메모가', "select add_memo_line($1, ' ✓ ')", [id]), /empty_memo/); await fails(as('메모가', "select add_memo_line($1, repeat('가', 2400))", [id]), /memo_long/)
  await as('메모나', 'select pin_memo($1, true)', [id]); assert.equal((await list('메모가'))[0].id, id); assert.equal(val(await as('메모나', 'select export_mine()')).memos.length, 1)
  await sys("update couples set status = 'ended' where id = $1", [cid]); assert.equal((await list('메모나')).length, 0); assert.equal((await list('메모가')).length, 2)
})

test('비공개 계정: 프로필만 보이고 서로 팔로우해야 글과 지도가 열린다', async () => {
  for (const [i, k] of ['잠가', '잠나', '잠다', '잠라'].entries()) { U[k] = `00000000-0000-4000-8000-00000000370${i}`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  const photo = `${U['잠가']}/${crypto.randomUUID()}.jpg`; await as('잠가', "select save_post('글', $1, '2026-01-05', true)", [[photo]])
  const id = val(await sys('select id from posts where author_id = $1', [U['잠가']])), sees = async k => [val(await as(k, "select feed('member', null, 20, $1)", [U['잠가']])).length, val(await as(k, "select feed('all', null, 100)")).filter(p => p.id === id).length, +val(await sys('select 1')) && (await as(k, 'select private.can_see_photo($1) v', [photo]).then(r => r[0].v, () => null))], mem = async k => val(await as(k, 'select member($1)', [U['잠가']])), follow = (a, b, on = true) => as(a, 'select follow($1, $2)', [U[b], on])
  assert.deepEqual((await sees('잠나')).slice(0, 2), [1, 1]); assert.equal((await mem('잠나')).private, false)
  await as('잠가', "select set_open('posts', 'mutual')"); await as('잠가', "select set_open('map', 'mutual')")
  let m = await mem('잠나'); assert.deepEqual([m.nickname, m.closed, m.private, m.map, m.posts], ['잠가', true, true, false, 0]); assert.deepEqual((await sees('잠나')).slice(0, 2), [0, 0]); assert.notEqual((await sees('잠나'))[2], true)
  // 한쪽만 팔로우해서는 열리지 않는다
  await follow('잠나', '잠가'); assert.deepEqual((await sees('잠나')).slice(0, 2), [0, 0]); await as('잠다', "select save_post('다', $1, '2026-01-05', true)", [[`${U['잠다']}/${crypto.randomUUID()}.jpg`]]); await follow('잠가', '잠다'); assert.deepEqual((await sees('잠다')).slice(0, 2), [0, 0]); await fails(as('잠나', 'select like_post($1, true)', [id]), /not_found/); await fails(as('잠나', 'select member_map($1)', [U['잠가']]), /not_found/)
  await follow('잠가', '잠나'); assert.deepEqual((await sees('잠나')).slice(0, 2), [1, 1]); m = await mem('잠나'); assert.deepEqual([m.closed, m.private, m.map], [false, true, true]); await as('잠나', 'select member_map($1)', [U['잠가']]); assert.equal((await sees('잠가'))[0], 1)
  await follow('잠가', '잠나', false); assert.deepEqual((await sees('잠나')).slice(0, 2), [0, 0])
  // 연결하면 둘 중 한 명만 켜도 상대방 글까지 함께 닫힌다
  await as('잠라', "select save_post('라', $1, '2026-01-05', true)", [[`${U['잠라']}/${crypto.randomUUID()}.jpg`]]); const other = async k => val(await as(k, "select feed('member', null, 20, $1)", [U['잠라']])).length; assert.equal(await other('잠다'), 1)
  const cid = val(await as('잠가', 'select create_couple()')); await sys('insert into couple_members (couple_id, user_id) values ($1, $2)', [cid, U['잠라']]); await sys("update couples set status = 'active', rep_id = $2 where id = $1", [cid, U['잠가']]); assert.equal(await other('잠다'), 0); assert.equal(val(await as('잠라', 'select my_open()')).partner.posts, 'mutual')
})

test('운영자: 회원·커플 명단과 운영자 전용 알림', async () => {
  for (const [i, k] of ['운영', '명가', '명나', '명다'].entries()) { U[k] = `00000000-0000-4000-8000-00000000380${i}`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  await sys('insert into private.admins (user_id) values ($1)', [U['운영']])
  const cid = val(await as('명가', 'select create_couple()')); await sys('insert into couple_members (couple_id, user_id) values ($1, $2)', [cid, U['명나']]); await sys("update couples set status = 'active', name = '명명' where id = $1", [cid])
  const people = async (w, q = '') => val(await as('운영', 'select admin_people($1, $2)', [w, q])), one = (await people('all', '명가')).list
  assert.equal(one.length, 2); assert.equal(one.find(p => p.nickname === '명가').mate, '명나'); assert.deepEqual((await people('solo', '명')).list.map(p => p.nickname), ['명다']); assert.equal((await people('us', '명')).found, 2); const all = await people('all'); assert.equal(all.all, all.us + all.solo); assert.ok(all.today >= 4)
  const c = val(await as('운영', "select admin_couples('명명')")); assert.equal(c.found, 1); assert.deepEqual(c.list[0].people.map(p => p.nickname).sort(), ['명가', '명나']); assert.equal(Object.keys(c.list[0]).includes('since'), false)
  for (const q of ["select admin_people()", "select admin_couples()", "select admin_space()"]) await fails(as('명가', q), /not_found/)
  const kinds = async k => val(await as(k, 'select alerts()')).list.map(a => a.kind); assert.ok((await kinds('운영')).includes('adm_join')); assert.ok((await kinds('운영')).includes('adm_couple')); assert.equal((await kinds('명다')).some(k => k.startsWith('adm_')), false)
  await as('명다', "select log_error('새 오류 하나', '/map')"); assert.ok((await kinds('운영')).includes('adm_error')); assert.ok(val(await as('운영', 'select admin_space()')).places > 0)
  assert.equal(val(await sys("select private.push_group('adm_join')")), 'admin'); assert.equal(val(await sys("select private.push_group('report_ask')")), 'admin'); assert.equal(val(await sys("select private.push_group('like')")), 'social'); assert.equal(val(await sys("select private.push_group('notice')")), 'news')
  await as('운영', "select set_push('admin', false)"); assert.equal(val(await as('운영', 'select my_push()')).prefs.admin, false); await as('운영', "select set_push('admin', true)")
  // 연결을 끊으면 커플 명단에서 빠진다
  await sys("update couples set status = 'ended' where id = $1", [cid]); assert.equal(val(await as('운영', "select admin_couples('명명')")).found, 0); assert.equal((await people('solo', '명')).found, 3)
})

test('일정 사진: 우리 둘만 보고, 빼면 파일을 지울 수 있다', async () => {
  const ks = ['표가', '표나', '표다']; for (const [i, k] of ks.entries()) { U[k] = `00000000-0000-4000-8000-00000000400${i}`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  const cid = val(await as('표가', 'select create_couple()')); await sys('insert into couple_members (couple_id, user_id) values ($1, $2)', [cid, U['표나']]); await sys("update couples set status = 'active', rep_id = $2 where id = $1", [cid, U['표가']])
  const tix = k => `${U[k]}/plan_${crypto.randomUUID()}.jpg`, up = async (k, n) => { for (const x of [n, n.replace('.jpg', '_t.jpg')]) await as(k, "insert into storage.objects (bucket_id, name) values ('photos', $1)", [x]) }, sees = (k, n) => as(k, 'select name from storage.objects where name = any ($1)', [[n, n.replace('.jpg', '_t.jpg')]]).then(r => r.length), rm = (k, n) => as(k, 'delete from storage.objects where name = any ($1) returning name', [[n, n.replace('.jpg', '_t.jpg')]]).then(r => r.length)
  const day = val(await sys("select to_char(now() at time zone 'Asia/Seoul' + interval '2 days', 'YYYY-MM-DD')")), save = (k, o = {}) => as(k, 'select save_plan($1, $2, photos => $3, plan => $4)', [o.title ?? '영화', day, o.photos ?? null, o.plan ?? null]).then(val), plans = async k => val(await as(k, 'select our_plans()'))
  const a1 = tix('표가'), a2 = tix('표가'), b1 = tix('표나'); for (const n of [a1, a2]) await up('표가', n); await up('표나', b1)
  assert.equal(await sees('표나', a1), 0, '붙이기 전에는 올린 사람만 본다')
  const id = await save('표가', { photos: [a1, a2] }); assert.deepEqual((await plans('표나'))[0].photos, [a1, a2]); assert.deepEqual([await sees('표나', a1), await sees('표다', a1)], [2, 0]); assert.equal(await rm('표나', a1), 0, '붙어 있는 사진은 상대방이 지우지 못한다')
  await fails(save('표다', { photos: [a1] }), /not_found/); await fails(save('표나', { photos: [a1] }), /not_found/); await fails(save('표가', { photos: [shot('표가')] }), /not_found/); await fails(save('표가', { photos: Array(6).fill(a1) }), /photo_count/)
  await save('표나', { plan: id, title: '심야 영화' }); assert.equal((await plans('표가'))[0].photos.length, 2, '사진을 보내지 않으면 그대로다')
  // 상대방이 빼도 파일까지 지운다
  await save('표나', { plan: id, photos: [a1, b1] }); assert.deepEqual(val(await as('표나', 'select photo_trash()')), [a2]); assert.deepEqual(val(await as('표다', 'select photo_trash()')), []); assert.equal(await rm('표다', a2), 0); assert.equal(await rm('표나', a2), 2); assert.deepEqual(val(await as('표나', 'select photo_trash()')), []); assert.equal(+val(await sys('select count(*) from private.photo_trash')), 0)
  // 연결을 끊으면 상대방 사진은 보이지 않고, 일정을 지우면 모두 정리할 목록에 들어간다
  await sys("update couples set status = 'ended' where id = $1", [cid]); assert.deepEqual([await sees('표나', a1), await sees('표가', a1)], [0, 2]); await sys("update couples set status = 'active' where id = $1", [cid]); assert.equal(await sees('표나', a1), 2)
  await as('표가', 'select delete_plan($1)', [id]); assert.deepEqual(val(await as('표가', 'select photo_trash()')).sort(), [a1, b1].sort()); assert.equal(await sees('표다', a1), 0); assert.equal(await rm('표가', b1), 2)
  await fails(as('표가', 'select * from private.photo_trash'), /permission/)
})

test('두 사람의 집: 켠 사람 것만, 뭉개서, 둘만 본다', async () => {
  const homes = async k => val(await as(k, 'select our_homes()')), share = (k, a, b) => as(k, 'select share_home($1, $2)', [a, b])
  assert.deepEqual((await homes('표가')).map(h => [h.name, h.mine, h.at]), [['표가', true, null], ['표나', false, null]]); assert.equal((await homes('표다')).length, 1)
  await share('표가', 37.456789, 126.705432); assert.deepEqual((await homes('표나')).map(h => h.at), [null, { lat: 37.457, lng: 126.705 }]); await fails(share('표가', 10, 10), /not_found/); await fails(as('표나', 'select * from private.homes'), /permission/)
  const day = val(await sys("select to_char(now() at time zone 'Asia/Seoul' + interval '3 days', 'YYYY-MM-DD')")), save = (k, home, o = {}) => as(k, 'select save_plan($1, $2, home => $3, plan => $4, place => $5)', ['낮잠', day, home, o.plan ?? null, o.place ?? null]).then(val), plans = async k => val(await as(k, 'select our_plans()')).filter(p => p.day === day)
  const id = await save('표나', U['표가']); assert.deepEqual((await plans('표가')).map(p => [p.home, p.place]), [[U['표가'], null]])
  await fails(save('표나', U['표다']), /not_found/); await fails(save('표나', U['표나'], { place }), /not_found/); await save('표가', null, { plan: id }); assert.equal((await plans('표가'))[0].home, null)
  await sys("update couples set status = 'ended' where id = (select couple_id from couple_members where user_id = $1)", [U['표가']]); assert.equal((await homes('표나')).length, 1); await fails(save('표나', U['표가']), /not_found/)
  await share('표가', null, null); assert.equal((await homes('표가'))[0].at, null)
})

test('여행: 둘이 함께 쓰고, 준비물을 만들고, 상대방에게 알린다', async () => {
  const ks = ['여가', '여나', '여다']; for (const [i, k] of ks.entries()) { U[k] = `00000000-0000-4000-8000-00000000420${i}`; await sys('insert into auth.users values ($1)', [U[k]]); await as(k, 'insert into profiles (id, nickname) values ($1, $2)', [U[k], k]) }
  assert.equal(val(await as('여가', "select coalesce(partner_push()::text, 'none')")), 'none')
  const cid = val(await as('여가', 'select create_couple()')); await sys('insert into couple_members (couple_id, user_id) values ($1, $2)', [cid, U['여나']]); await sys("update couples set status = 'active', rep_id = $2 where id = $1", [cid, U['여가']])
  const d = async n => val(await sys("select to_char((now() at time zone 'Asia/Seoul')::date + $1::int, 'YYYY-MM-DD')", [n])), d1 = await d(1), d3 = await d(3), trips = async k => val(await as(k, 'select our_trips()')), al = async (k, ...kinds) => val(await as(k, 'select alerts()')).list.filter(x => kinds.includes(x.kind))
  const id = val(await as('여가', "select save_trip(' 부산  여행 ', $1, $2, '광안리 숙소', true)", [d1, d3])); const [t] = await trips('여나'); assert.deepEqual([t.title, t.start, t.end, t.stay, t.mine, t.memo.body], ['부산 여행', d1, d3, '광안리 숙소', false, '']); assert.equal((await trips('여다')).length, 0)
  await as('여나', 'select add_memo_line($1, $2)', [t.memo.id, '충전기']); assert.equal((await trips('여가'))[0].memo.body.trim(), '충전기'); assert.equal(val(await as('여가', 'select our_memos()'))[0].title, '부산 여행 준비물')
  assert.match((await al('여나', 'trip_new'))[0].title, /^부산 여행 · .+부터$/); assert.equal((await al('여가', 'trip_new')).length, 0)
  await as('여나', "select save_trip('부산', $1, $1, trip => $2, pack => true)", [d3, id]); assert.equal((await al('여가', 'trip_edit')).length, 1); assert.equal(val(await as('여가', 'select our_memos()')).length, 1, '준비물은 하나만 만든다')
  for (const [a, b] of [[d3, d1], [d1, await d(40)], ['1999-01-01', '1999-01-02']]) await fails(as('여가', "select save_trip('x', $1, $2)", [a, b]), /trip_day/)
  await fails(as('여다', "select save_trip('x', $1, $1, trip => $2)", [d1, id]), /not_found/); await fails(as('여다', 'select delete_trip($1)', [id]), /not_found/); await fails(as('여가', 'select * from private.trips'), /permission/)
  // 일정 알림에는 시간도 적는다. 상대방 알림이 켜져 있는지도 알 수 있다.
  await as('여가', "select save_plan('심야 영화', $1, '01:00')", [d3]); assert.match((await al('여나', 'plan_new'))[0].title, /^심야 영화 · \d+월 \d+일 오전 1:00$/)
  assert.equal(val(await as('여가', 'select partner_push()')), false); await sys("insert into private.push_subs (user_id, endpoint, p256dh, auth, pushed_at) values ($1, 'https://x/tr', 'p', 'a', now())", [U['여나']]); assert.equal(val(await as('여가', 'select partner_push()')), true)
  await as('여나', "select set_push('us', false)"); assert.equal(val(await as('여가', 'select partner_push()')), false)
  await as('여가', 'select delete_trip($1)', [id]); assert.equal((await trips('여나')).length, 0); assert.equal(val(await as('여가', 'select our_memos()')).length, 1, '준비물 메모는 남는다')
  await sys("select private.send_push()")
})
