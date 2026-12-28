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
const near = (k, kind = '') => as(k, 'select * from places_in(37.5, 127.0, 37.6, 127.1, $1)', [kind])

before(async () => {
  db = new PGlite({ extensions: { pg_trgm } })
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;`)
  for (const f of ['0001_core', '0002_categories', '0003_places', '0004_courses', '0005_bucket', '0006_bucket_categories'])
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
  await fails(as('b', 'select publish_place($1)', [place]), /visit_first/)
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
  await fails(reg('c', '옛 종류', { lat: 37.57, category: '맛집' }), /check constraint/)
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
const checkIn = (k, id, lat = AT.lat, lng = AT.lng, acc = 20) => as(k, 'select check_in($1, $2, $3, $4)', [id, lat, lng, acc]).then(val)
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

test('방문 인증: 200m 안, 한 곳에 한 번, 하루 5곳', async () => {
  const far = await checkIn('c', place, AT.lat + 0.003)
  assert.equal(far.ok, false); assert.ok(far.meters > 320 && far.meters < 350)
  assert.equal((await as('c', 'select * from checkins')).length, 0)
  for (const [la, ln, ac] of [[AT.lat, AT.lng, 900], [NaN, AT.lng, 10], [AT.lat, AT.lng, -1], [null, null, null], [AT.lat, AT.lng, NaN]]) await fails(checkIn('c', place, la, ln, ac), /weak_gps/)
  await fails(checkIn('c', secret, 37.5461), /not_found/)
  assert.equal((await checkIn('a', place, AT.lat + 0.001)).ok, true)
  await fails(checkIn('a', place), /already_checked/)
  assert.equal((await near('a')).find(r => r.id === place).checked, true)
  assert.equal((await near('b')).find(r => r.id === place).checked, false, '인증은 각자 한다')
  assert.equal((await as('b', 'select * from checkins')).length, 1)
  assert.equal((await as('c', 'select * from checkins')).length, 0)
  assert.equal(val(await sys("select visited_on = (now() at time zone 'Asia/Seoul')::date from visits where user_id = $1 and place_id = $2", [U.a, place])), true)
  const ended = await reg('a', '끝난 행사', { category: '팝업', ends: '2025-01-10', lat: 37.561 })
  await fails(checkIn('a', ended, 37.561), /not_open/)
  const more = []
  for (let i = 0; i < 5; i++) more.push(await reg('a', '인증 ' + '가나다라마'[i], { lat: 37.565, different: true }))
  for (const id of more.slice(0, 4)) assert.equal((await checkIn('a', id, 37.565)).ok, true)
  await fails(checkIn('a', more[4], 37.565), /day_limit/)
  await fails(as('a', 'insert into checkins (user_id, place_id) values ($1, $2)', [U.a, more[4]]), /permission denied/)
  await fails(as('a', 'delete from checkins'), /permission denied/)
  assert.ok(!Object.keys((await sys('select * from checkins'))[0]).some(k => /lat|lng/.test(k)), '위치는 남기지 않는다')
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
  assert.equal((await as('b', 'select * from checkins')).length, 0)
  assert.ok(!(await near('e')).some(r => r.id === place))
  assert.ok((await as('c', 'select id from our_places()')).some(r => r.id === place), '이미 저장한 사람에게는 계속 보인다')
  const a = (await as('a', 'select id from our_places()')).map(r => r.id)
  assert.ok(a.length < before && a.includes(solo))
  assert.equal((await as('b', 'select id from our_places()')).some(r => r.id === solo), true)
  assert.equal((await as('a', 'select * from visits where user_id = $1', [U.b])).length, 0)
  assert.equal((await as('a', 'select * from bucket_notes where couple_id is not null')).length, 2, '둘이 쓴 후기는 30일 동안 볼 수 있다')
  assert.equal((await as('a', 'delete from bucket_notes where couple_id is not null returning id')).length, 0)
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
