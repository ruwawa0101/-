import { test } from 'node:test'
import assert from 'node:assert/strict'
import { addDays, dayCount, nextYearly, today, upcoming } from '../lib/dates.ts'
import { youtubeId } from '../lib/youtube.ts'
import { safeNext } from '../lib/safe-next.ts'
import { characterName, isCharacterKey } from '../lib/characters.ts'

test('날짜 계산', () => {
  assert.equal(today(new Date('2026-12-21T15:30:00Z')), '2026-12-22')
  assert.equal(dayCount('2025-11-06', '2026-12-22'), 412)
  assert.equal(addDays('2025-11-06', 99), '2026-02-13')
  assert.equal(nextYearly('2000-02-29', '2026-12-22'), '2027-02-28')
  assert.equal(nextYearly('2000-02-29', '2028-01-01'), '2028-02-29')
  assert.equal(nextYearly('1998-12-22', '2026-12-22'), '2026-12-22')
})
test('다가오는 날', () => {
  const l = upcoming({ since: '2025-11-06', people: [{ nickname: '지우', birthday: '1998-12-26' }], events: [{ id: '1', title: '첫 여행', on_date: '2024-01-01', yearly: true }, { id: '2', title: '지난 일', on_date: '2024-01-01', yearly: false }] }, '2026-12-22')
  assert.deepEqual(l.slice(0, 3).map(e => [e.title, e.left]), [['지우의 생일', 4], ['첫 여행', 10], ['만난 지 500일', 88]])
  assert.ok(l.some(e => e.title === '2주년' && e.date === '2027-11-06') && !l.some(e => e.title === '지난 일'))
  const first = upcoming({ since: '2026-12-22', people: [], events: [] }, '2026-12-22')
  assert.ok(first.some(e => e.title === '1주년' && e.date === '2027-12-22'))
  assert.equal(upcoming({ since: '2026-01-01', people: [], events: [] }, '2026-04-10')[0].title, '만난 지 100일')
})
test('유튜브 주소', () => {
  for (const u of ['https://www.youtube.com/watch?v=abcdefghijk&t=3', 'youtu.be/abcdefghijk?si=1', 'https://m.youtube.com/shorts/abcdefghijk', 'https://youtube.com/live/abcdefghijk']) assert.equal(youtubeId(u), 'abcdefghijk', u)
  for (const u of ['', 'https://evil.com/watch?v=abcdefghijk', 'https://youtube.com.evil.com/watch?v=abcdefghijk', 'https://youtube.com/watch?v=short', 'javascript:alert(1)']) assert.equal(youtubeId(u), null, u)
})
test('로그인 뒤 이동 주소', () => {
  assert.equal(safeNext('/invite/abc?x=1'), '/invite/abc?x=1')
  for (const u of [null, '', 'https://evil.com', '//evil.com', '/\\evil.com', '/..//evil.com', '/\t/evil.com', 'javascript:1']) assert.equal(safeNext(u), '/', String(u))
})
test('캐릭터', () => {
  assert.equal(characterName('animal:2:2'), '옐로우 호랑이')
  assert.ok(isCharacterKey('animal:11:4') && !isCharacterKey('animal:12:0') && !isCharacterKey('peach2'))
})

import { cluster, mapLink, openLinks } from '../lib/place.ts'
import { category, rows, toPlace } from '../scripts/shops.mjs'

test('지도 링크', () => {
  assert.equal(mapLink(''), '')
  assert.equal(mapLink('[네이버지도]\n카페\nhttps://naver.me/AbC1'), 'https://naver.me/AbC1')
  assert.equal(mapLink('place.map.kakao.com/123'), 'https://place.map.kakao.com/123')
  for (const bad of ['https://evil.com/naver.me', 'https://naver.me.evil.com/a', 'https://naver.me@evil.com/a', 'javascript:alert(1)', '그냥 글']) assert.equal(mapLink(bad), null, bad)
  const l = openLinks({ name: '둥근 식탁', address: '서울 성동구 서울숲길 1', link: 'https://kko.to/x' })
  assert.equal(l.kakao, 'https://kko.to/x')
  assert.equal(decodeURIComponent(l.naver), 'https://map.naver.com/p/search/둥근 식탁 서울 성동구')
})

test('핀 묶기', () => {
  const g = cluster([{ x: 1, y: 1, item: 'a' }, { x: 9, y: 9, item: 'b' }, { x: 200, y: 1, item: 'c' }, { x: 2, y: 2, item: 'd', alone: true }])
  assert.deepEqual(g.map(x => x.items.join('')), ['ab', 'c', 'd'])
  assert.equal(g[0].x, 5)
})

test('공공데이터 읽기', async () => {
  const out: string[][] = []
  for await (const r of rows(['\uFEFF가,"나,', '1""2"\r\n"줄\n바꿈",끝'])) out.push(r)
  assert.deepEqual(out, [['가', '나,1"2'], ['줄\n바꿈', '끝']])
  assert.equal(category('음식', '비알코올 ', '카페', '커피집'), '카페')
  assert.equal(category('음식', '한식', '백반/한정식', '밥집'), null)
  assert.equal(category('음식', '서양식', '파스타/스테이크', '골목 파스타'), '음식')
  assert.equal(category('음식', '주점', '요리 주점', '필단란주점'), null)
  assert.deepEqual(['별노래연습장', '별코인노래연습장'].map(n => category('예술·스포츠', '유원지·오락', '노래방', n)), [null, '놀거리'])
  assert.deepEqual([category('소매', '장식품 소매', '예술품 소매업', '갤러리봄'), category('수리·개인', '이용·미용', '미용실', '헤어갤러리')], ['전시', null])
  assert.deepEqual(['보드게임카페 놀자', '치즈홀덤'].map(n => category('예술·스포츠', '유원지·오락', '기타 오락장', n)), ['놀거리', null])
  assert.equal(category('음식', '주점', '일반 유흥 주점', '술집'), null)
  assert.equal(category('소매', '의류', '남성 의류', '옷집'), null)
  const o = { 상가업소번호: 'MA1', 상호명: '커피집', 지점명: '성수점', 상권업종대분류명: '음식', 상권업종중분류명: '비알코올', 상권업종소분류명: '카페', 시도명: '서울특별시', 시군구명: '성동구', 지번주소: '지번', 도로명주소: '', 경도: '127.05', 위도: '37.54' }
  assert.deepEqual([toPlace(o, '2026-09-30')?.name, toPlace(o, '2026-09-30')?.address], ['커피집 성수점', '지번'])
  assert.equal(toPlace({ ...o, 위도: '' }, '2026-09-30'), null)
})

import { distance, length, meters, move, problem, shareText } from '../lib/course.ts'
import type { Place } from '../lib/place.ts'

test('코스: 거리, 순서, 갈 수 없는 날', () => {
  const a = { lat: 37.5446, lng: 127.0559 }, b = { lat: 37.5456, lng: 127.0559 }
  assert.equal(Math.round(meters(a, b)), 111)
  assert.equal(Math.round(length([a, b, a])), 223)
  assert.equal(length([a]), 0)
  assert.deepEqual([distance(0), distance(114), distance(996), distance(1040)], ['0m', '110m', '1.0km', '1.0km'])
  assert.deepEqual([move([1, 2, 3], 0, 2), move([1, 2, 3], 0, -1), move([1, 2, 3], 2, 0)], [[2, 3, 1], [1, 2, 3], [3, 1, 2]])
  const p = { name: '향수 팝업', address: '', link: '', closed: false, starts_on: '2026-12-24', ends_on: '2026-12-26' } as Place
  assert.deepEqual(['2026-12-23', '2026-12-24', '2026-12-26', '2026-12-27'].map(d => problem(p, d)), ['12월 24일에 시작해요', '', '', '12월 26일에 끝나는 곳이에요'])
  assert.equal(problem({ ...p, closed: true }, '2026-12-25'), '문을 닫은 곳이에요')
  assert.equal(shareText({ title: '산책', on_date: null, stops: [p, { ...p, name: '공원', address: '서울 성동구', link: 'https://naver.me/a' }] }), '산책\n1. 향수 팝업\n2. 공원 · 서울 성동구\n   https://naver.me/a')
})
test('다가오는 날에 코스가 함께 나온다', () => {
  const r = upcoming({ since: null, people: [], events: [], courses: [{ id: 'c1', title: '산책', on_date: '2026-12-26' }, { id: 'c2', title: '지난 코스', on_date: '2026-12-01' }] }, '2026-12-23')
  assert.deepEqual(r, [{ course: 'c1', title: '산책', date: '2026-12-26', left: 3 }])
})

import { bucketSum, fill, itemSum, search, toItems, todoFill, type BucketRow, type Note, type Todo } from '../lib/bucket.ts'
test('버킷: 둘 다 남겨야 채워진다', () => {
  const n = (mine: boolean, visited_on: string, personal = false) => ({ id: visited_on + mine, mine, personal, visited_on, body: 'x' }) as Note
  const a = n(true, '2026-01-01'), b = n(false, '2026-01-01'), own = n(true, '2025-01-01', true)
  assert.deepEqual([[], [a], [b], [a, b], [own], [own, b]].map(x => fill(x, true)), [0, 1, 3, 2, 0, 3])
  assert.equal(fill([own], false), 2)
  const row = (p: object, notes: Note[]) => ({ place: { ends_on: null, visited_on: null, ...p }, notes }) as BucketRow
  assert.deepEqual(bucketSum([row({}, [a, b]), row({}, [b]), row({ ends_on: '2025-12-01' }, []), row({ ends_on: '2025-12-01', visited_on: '2025-11-30' }, [])], true, '2026-01-05'), { all: 3, done: 1, turn: 1 })
})

test('버킷: 장소와 할 일을 한 목록에서 찾는다', () => {
  const row = (id: string, name: string, body = '', title: string | null = null) => ({ place: { id, name, address: '서울 성동구', category: '카페', ends_on: null, visited_on: null }, notes: body ? [{ body, mine: true, personal: false }] : [], title }) as unknown as BucketRow
  const todo = (id: string, title: string, who: boolean[], personal = false) => ({ id, title, personal, checks: who.map(mine => ({ mine, day: '2026-01-01' })) }) as Todo
  const cats = [{ id: 'k', name: '봄에 가기', personal: false, hidden: false, places: ['1'], todos: ['3'] }]
  const items = toItems([row('1', '유리 온실', '', '차 마시기'), row('2', '느린 커피', '창가 자리 최고')], [todo('3', '캠핑', [true, false]), todo('4', '장보기', [false]), todo('5', '혼자', [true], true)], cats, true, '2026-01-05')
  assert.deepEqual(items.map(i => [i.name, i.spot, i.state, i.cats.length]), [['차 마시기', '유리 온실', 0, 1], ['느린 커피', '', 1, 0], ['캠핑', '', 2, 1], ['장보기', '', 3, 0], ['혼자', '', 2, 0]])
  assert.deepEqual(itemSum(items), { all: 5, done: 2, turn: 1 }); assert.equal(todoFill(todo('6', 'x', [true]), false), 2)
  const ids = (q: string) => search(items, q).map(r => r.id).join()
  assert.deepEqual(['유리온실', '봄에', '창가', '성동 커피', '성동', '없음', '할일'].map(ids), ['1', '1,3', '2', '2', '1,2', '', '3,4,5'])
})

import { cells, goal, monthMarks, nextMonth, sidoOf, spread, stats } from '../lib/recent.ts'
test('달력: 기념일, 코스, 방문을 날짜에 표시한다', () => {
  const src = { since: '2026-10-10', people: [{ nickname: '루루', birthday: '2000-02-29' }], events: [{ id: 'e', title: '첫 여행', on_date: '2025-01-17', yearly: true }, { id: 'f', title: '한 번', on_date: '2026-01-17', yearly: false }],
    courses: [{ title: '산책', on_date: '2027-01-05', done_on: '2027-01-06' }], visits: [{ name: '카페', visited_on: '2027-01-06' }] }
  const names = (ym: string, d: string) => (monthMarks(src, ym)[d] ?? []).map(x => x.title)
  assert.deepEqual([names('2027-01', '2027-01-17'), names('2027-01', '2027-01-06'), names('2027-01', '2027-01-05')], [['만난 지 100일', '첫 여행'], ['산책', '카페'], []])
  assert.deepEqual([names('2027-02', '2027-02-28'), names('2027-10', '2027-10-10'), names('2026-10', '2026-10-10')], [['루루의 생일'], ['1주년'], ['처음 만난 날']])
  assert.deepEqual([nextMonth('2026-12', 1), nextMonth('2027-01', -1), cells('2027-02').filter(Boolean).length, cells('2027-01').indexOf('2027-01-01')], ['2027-01', '2026-12', 28, 5])
})
test('통계와 스탬프', () => {
  const p = (id: string, category: string, visited_on: string | null, address: string, lat = 37.5, lng = 127) => ({ id, category, visited_on, address, lat, lng }) as never
  const list = [p('1', '카페', '2026-12-01', '서울특별시 성동구 1'), p('2', '카페', '2026-12-01', '서울특별시 성동구 2', 37.51, 127.01), p('3', '산책', '2026-07-31', '부산 해운대구', 35, 129), p('4', '음식', null, '', 33, 126)]
  const s = stats(list, [{ done_on: '2026-11-02' }, { done_on: null }], '2026-12-28')
  assert.deepEqual([s.days, s.been, s.month, s.courses, s.kinds, s.town], [3, 3, 1, 2, [['카페', 2], ['산책', 1]], ['서울특별시 성동구', 2]])
  assert.deepEqual(s.months, [['7월', 1], ['8월', 0], ['9월', 0], ['10월', 0], ['11월', 1], ['12월', 1]])
  assert.deepEqual([goal(0), goal(4), goal(5), sidoOf('서울특별시 성동구'), sidoOf('제주 제주시'), sidoOf('어딘가')], [1, 5, 10, '서울', '제주', ''])
  assert.deepEqual([spread([]).length, spread(list).length, spread([list[2]])[0].x], [0, 2, 50])
})

import { ago } from '../lib/dates.ts'
import { need } from '../lib/territory.ts'
test('지난 시간과 점령까지 남은 인증', () => {
  const now = Date.parse('2026-12-28T12:00:00Z'), at = (m: number) => ago(new Date(now - m * 60_000).toISOString(), now)
  assert.deepEqual([0, 5, 60, 1440 * 2, 1440 * 8].map(at), ['방금', '5분 전', '1시간 전', '2일 전', '12월 20일 (일)'])
  assert.deepEqual([need(20, 20), need(25, 0), need(220, 50)], [1, 3, 18])
})

import { channel, instagram, ytUrl } from '../lib/channel.ts'
test('인스타그램과 유튜브 채널 주소를 알아본다', () => {
  assert.deepEqual(['', 'ourly.app', '@ourly', 'https://www.instagram.com/ourly/?hl=ko', 'instagram.com/reel/abc', 'a b', 'https://evil.com/x'].map(instagram), ['', 'ourly.app', 'ourly', 'ourly', null, null, null])
  assert.deepEqual(['', '@ourly', '우리데이트', 'https://youtube.com/@ourly/videos', 'https://www.youtube.com/channel/UCabcdefghijklmnopqrstuv', 'https://youtu.be/abcdefghijk', '@a"b<c'].map(channel), ['', '@ourly', '@우리데이트', '@ourly', 'UCabcdefghijklmnopqrstuv', null, null])
  assert.equal(ytUrl('@우리'), 'https://www.youtube.com/@%EC%9A%B0%EB%A6%AC')
})

import { youtubeIds } from '../lib/youtube.ts'
test('유튜브 링크 여러 개', () => {
  assert.deepEqual([[''], ['youtu.be/abcdefghijk', '', 'https://youtube.com/watch?v=abcdefghijk', 'youtu.be/bbbbbbbbbbb'], ['youtu.be/abcdefghijk', 'evil.com']].map(youtubeIds), [[], ['abcdefghijk', 'bbbbbbbbbbb'], null])
})

import { filled, shade } from '../lib/recent.ts'
test('우리 지도 채우기: 다녀온 곳을 지역으로 묶는다', () => {
  const p = (address: string, visited_on: string | null = '2026-12-01') => ({ address, visited_on }) as never
  const r = filled([p('서울특별시 성동구 1'), p('서울 성동구 2'), p('광주광역시 동구 1'), p('전남 여수시 1'), p('제주 제주시 1', null), p('')])
  assert.deepEqual([Object.keys(r.areas), r.areas['서울'].n, r.areas['서울'].towns['성동구'].length, r.areas['전남광주'].n, r.lost], [['서울', '전남광주'], 2, 2, 2, 1])
  assert.deepEqual([0, 1, 3, 6, 10].map(shade).length, new Set([0, 1, 3, 6, 10].map(shade)).size)
})

import { readFileSync } from 'node:fs'
test('지도 자료: 시·도와 시·군·구가 모두 있다', () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../public/${f}.json`, import.meta.url), 'utf8')) as { r: string; b: number[] }[]
  const big = new Set(read('korea').map(s => s.r)), small = read('towns')
  assert.equal(big.size, 16); assert.equal(new Set(small.map(s => s.r)).size, small.length); assert.ok(small.every(s => big.has(s.r.split(' ')[0]) && s.b.length === 4))
  for (const r of ['서울 성동구', '경기 수원시', '인천 제물포구', '인천 검단구', '대구 군위군', '전남광주 북구', '경북 울릉군']) assert.ok(small.some(s => s.r === r), r)
})

import { FILL, hold, place, whole } from '../lib/crop.ts'
test('사진 맞추기: 빈 곳 없이 채우고, 전체를 넣을 수 있다', () => {
  const wide = { width: 1600, height: 900 }, near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`)
  const f = place(wide, 900, 900, FILL); near(f.iw, 1600); near(f.ih, 900); near(f.left, -350); near(f.top, 0)
  const far = place(wide, 900, 900, hold(wide, 900, 900, { s: 1, x: 9, y: 9 })); near(far.left, 0); near(far.top, 0)
  near(whole(wide, 900, 900), 900 / 1600); const all = place(wide, 900, 900, hold(wide, 900, 900, { s: 0, x: 0, y: 0 })); near(all.iw, 900); near(all.left, 0); assert.ok(all.top > 0)
  assert.equal(hold(wide, 900, 900, { s: 99, x: 0, y: 0 }).s, 5)
})

test('결혼한 날과 알림 시점, 지도 골라보기', () => {
  const s = { since: null, people: [], events: [] }
  assert.deepEqual(upcoming({ ...s, wed: '2024-05-01' }, '2026-04-28').map(e => [e.title, e.left]), [['결혼 2주년', 3]])
  assert.deepEqual(upcoming({ ...s, wed: '2027-05-01' }, '2027-04-30').map(e => [e.title, e.left]), [['결혼식', 1]])
  const load = (at?: number[]) => notes({ subs: [], quiet: false, days: { ...s, at, wed: '2024-05-01', courses: [], popups: [] } }, '2026-04-28')
  assert.equal(load().length, 0); assert.equal(load([3, 0])[0].body, '3일 뒤: 결혼 2주년')
  const p = (id: string, lat: number, o = {}) => ({ id, name: id, category: '카페', address: '', lat, lng: 127, saved: false, visited_on: null, is_public: true, ours: false, checked: false, closed: false, link: '', ends_on: null, ...o }) as unknown as Place
  const l = [p('a', 37.5), p('b', 37.52, { visited_on: '2026-01-01' }), p('c', 37.6, { saved: true })], st = { a: [3.5, 1], b: [4.8, 2] } as Stars, at = { lat: 37.5, lng: 127 }, ids = (f: Partial<Filter>) => sift(l, { ...NO_FILTER, ...f }, st, at, meters).map(x => x.id).join('')
  assert.deepEqual([ids({}), ids({ been: 'yes' }), ids({ been: 'no' }), ids({ been: 'saved' }), ids({ star: 4 }), ids({ km: 3 }), ids({ sort: 'star' })], ['abc', 'b', 'ac', 'c', 'b', 'ab', 'bac'])
})
import { NO_FILTER, sift, type Filter, type Stars } from '../lib/place.ts'
import { notes } from '../lib/alerts.ts'

test('버킷을 둘이 각각 몇 개 채웠는지', () => {
  const t = (id: string, checks: boolean[], personal = false): Todo => ({ id, title: id, personal, checks: checks.map(mine => ({ mine, day: '2026-01-01' })) })
  assert.deepEqual(eachSum(toItems([], [t('1', []), t('2', [true]), t('3', [true, false]), t('4', [false]), t('5', [true], true)], [], true, '2026-01-02')), { all: 4, mine: 2, other: 2, solo: 1 })
})
import { eachSum } from '../lib/bucket.ts'

test('기록 내려받기: 묶은 파일이 열리고, 글에 적은 코드는 글자로만 남는다', async () => {
  const b = zip([{ name: '내 기록.html', data: new TextEncoder().encode('안녕') }, { name: 'photos/a.jpg', data: new Uint8Array([1, 2, 3]) }]); writeFileSync('/tmp/t.zip', Buffer.from(await b.arrayBuffer()))
  assert.equal(execSync(`python3 -c "import zipfile;z=zipfile.ZipFile('/tmp/t.zip');print(z.testzip(),z.namelist(),z.read('내 기록.html').decode())"`).toString().trim(), "None ['내 기록.html', 'photos/a.jpg'] 안녕")
  const html = page({ at: '2026-12-29T00:00:00Z', me: { nickname: '<b>나', birthday: null, bio: '' }, couple: null, posts: [{ day: '2026-12-20', body: '<script>alert(1)</script>', photos: ['x'], videos: ['"><img'], tags: [], open: false, place: "'온실'" }], visits: [], saves: [], reviews: [], notes: [], todos: [], days: [], courses: [] }, { x: 'photos/a.jpg' })
  assert.ok(!/<script|<b>나|youtu.be\/">/.test(html)); assert.ok(html.includes('photos/a.jpg'))
  assert.equal(clean('GET https://x.kr/a?token=abc /invite/SECRET me@x.kr 00000000-0000-4000-8000-000000000001'), 'GET https://x.kr/a /invite/* * *')
})
test('버킷 목표 날짜', () => {
  assert.deepEqual([left({ day: '2026-12-31' }, '2026-12-29'), left({ day: '2026-12-29' }, '2026-12-29'), left({ day: '2026-12-27' }, '2026-12-29')], ['D-2', '오늘', '2일 지남'])
  const g = [{ id: '1', title: '캠핑', day: '2026-12-30', done: false }, { id: '2', title: '끝', day: '2026-12-30', done: true }]
  assert.deepEqual(upcoming({ since: null, people: [], events: [], goals: g }, '2026-12-29').map(e => [e.bucket, e.title, e.left]), [['1', "버킷 '캠핑'", 1]])
})
import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { left } from '../lib/bucket.ts'
import { clean } from '../lib/clean.ts'
import { page } from '../lib/export.ts'
import { zip } from '../lib/zip.ts'
import { clock, gap, inTime, nextAt, reminds, stage, type Plan } from '../lib/plan.ts'
import { line as said, notes as phone } from '../lib/alerts.ts'
import { googleLink as toGoogle, monthMarks as marksOf, weekOf } from '../lib/recent.ts'
test('데이트 일정', () => {
  assert.deepEqual(['00:05', '09:30', '12:00', '19:05'].map(clock), ['오전 12:05', '오전 9:30', '오후 12:00', '오후 7:05'])
  assert.ok(reminds('').some(r => r.n === 0) && !reminds('').some(r => r.n === 60)); assert.ok(reminds('10:00').some(r => r.n === 60) && !reminds('10:00').some(r => r.n === 0))
  const p = (id: string, day: string, at: string | null) => ({ id, title: id, day, at, memo: '', remind: [], mine: true, who: null, place: null }), plans = [p('밤', '2027-01-02', '20:00'), p('낮', '2027-01-02', '12:00'), p('지남', '2026-12-01', null)]
  assert.deepEqual(upcoming({ since: null, people: [], events: [], plans }, '2026-12-30').map(e => [e.plan, e.left, e.at]), [['낮', 3, '12:00'], ['밤', 3, '20:00']])
  assert.deepEqual([weekOf('2027-01-02')[0], weekOf('2027-01-02')[6], weekOf('2027-01-03')[0]], ['2026-12-27', '2027-01-02', '2027-01-03'])
  assert.deepEqual(marksOf({ since: null, people: [], events: [], courses: [], visits: [], plans }, '2027-01')['2027-01-02'].map(m => m.kind), ['plan', 'plan'])
  assert.ok(decodeURIComponent(toGoogle('밤', '2027-01-31', '23:00')).includes('dates=20270131T230000/20270201T010000')); assert.ok(toGoogle('날', '2027-01-31').includes('20270131%2F20270201'))
  const a = { kind: 'plan', at: '', who: null, n: 60, ref: 'x', title: '성수 · 오후 7:30', fresh: true }
  assert.deepEqual(said(a), ['1시간 뒤: 성수 · 오후 7:30', '/calendar?plan=x']); assert.deepEqual(phone({ subs: [], quiet: true, list: [a] }, '2026-12-30'), [{ body: '새 소식이 있어요', url: '/alerts' }])
})
test('하루 일정은 시간 순서로 이어진다', () => {
  const p = (id: string, at: string | null, day = '2026-12-30') => ({ id, at, day }) as Plan, l = [p('밤', '19:30'), p('미정', null), p('낮', '12:00')], g = (a: string, b: string) => gap({ at: a }, { at: b })
  assert.deepEqual(inTime(l).map(x => x.id), ['낮', '밤', '미정']); assert.deepEqual([g('12:00', '13:30'), g('12:00', '14:00'), g('12:00', '12:00')], ['1시간 30분', '2시간', '']); assert.deepEqual([nextAt('09:30'), nextAt('22:10'), nextAt(null)], ['11:30', '', ''])
  assert.deepEqual(l.map(x => stage(l, x, '2026-12-30', '13:00')), ['on', '', 'past']); assert.equal(stage(l, l[0], '2026-12-29', '13:00'), ''); assert.equal(stage(l, l[1], '2026-12-31', '13:00'), 'past')
})
import { dayTotal, legKey, legLink, legText, routeLink, tight, total, travel, wayOf, ways, wayText } from '../lib/travel.ts'
test('이동 시간과 길찾기 주소', () => {
  const at = (name: string, lat: number, lng: number) => ({ id: name, name, lat, lng }), a = at('성수, 카페/1', 37.5446, 127.0559), b = at('서울숲', 37.5446, 127.0445), gn = at('강남', 37.498, 127.0276), bs = at('부산', 35.1587, 129.1604), jj = at('제주', 33.4996, 126.5312)
  const t = travel(a, b)!; assert.ok(t.walk! > 15 && t.walk! < 25 && t.car < t.walk!); assert.equal(travel(a, gn)!.walk, null); assert.ok(travel(a, bs)!.car > 240 && travel(a, bs)!.car < 420); assert.equal(travel(a, jj), null)
  assert.match(legText(a, b), /^걸어서 약 \d+분 · 차로 약 \d+분 \(직선 1\.0km\)$/); assert.equal(legText(a, a), '바로 옆이에요'); assert.match(legText(a, jj), /비행기/)
  assert.equal(legLink(a, b, 'walk'), `https://map.kakao.com/link/by/walk/${encodeURIComponent('성수  카페 1')},37.5446,127.0559/${encodeURIComponent('서울숲')},37.5446,127.0445`); assert.ok(legLink(a, gn, 'bus').includes('/by/traffic/'))
  assert.ok(routeLink([a, b, gn]).includes('/by/car/')); assert.equal(routeLink([a]), ''); assert.equal(routeLink(Array(8).fill(a)), ''); assert.equal(total([a, jj]), ''); assert.match(total([a, b, gn]), /^이동 약 /)
  assert.ok(tight(a, gn, 10) && !tight(a, b, 60))
  assert.deepEqual(ways(a, b).map(w => w.way), ['walk', 'bus', 'car']); assert.deepEqual(ways(a, bs).map(w => w.way), ['bus', 'car']); assert.deepEqual(ways(a, jj), [])
  assert.equal(wayOf(a, b, {})!.way, 'walk'); assert.equal(wayOf(a, gn, {})!.way, 'car'); const pick = { [legKey(a, gn)]: 'bus' as const }; assert.equal(wayOf(a, gn, pick)!.way, 'bus'); assert.match(wayText(wayOf(a, gn, pick)!), /^대중교통 \d+분$/)
  assert.equal(wayOf(a, bs, { [legKey(a, bs)]: 'walk' })!.way, 'car', '걸을 수 없는 거리면 처음 방법으로'); assert.notEqual(dayTotal([{ a, b: gn }], {}), dayTotal([{ a, b: gn }], pick)); assert.equal(dayTotal([], {}), '')
  const w = Object.fromEntries(ways(a, gn).map(x => [x.way, x.min])); assert.ok(w.bus > 30 && w.bus < 45 && w.car < w.bus && w.walk > 90, JSON.stringify(w)); assert.ok(ways(a, bs)[0].min > 200 && ways(a, bs)[0].min < 420)
})
import { share as part, until } from '../lib/talk.ts'
test('커뮤니티 투표 비율과 남은 시간', () => {
  assert.deepEqual([part([0, 0], 0), part([1, 2], 0), part([1, 2], 1)], [0, 33, 67]); const now = Date.parse('2026-12-30T00:00:00Z'), at = (m: number) => new Date(now + m * 60_000).toISOString()
  assert.deepEqual([until(null, now), until(at(-1), now), until(at(30), now), until(at(90), now), until(at(4320), now)], ['', '투표 끝', '30분 남음', '1시간 남음', '3일 남음'])
  assert.deepEqual(said({ kind: 'talk_note', at: '', who: '익명 1', n: 3, ref: 'x', title: '선물', fresh: true }), ['익명 1님 외 댓글 2개: 선물', '/talk?id=x'])
})

test('우리 탭 순서: 저장한 순서를 지키고, 새 칸은 제자리에 끼운다', async () => {
  const { HOME, readHome, writeHome } = await import('../lib/order.ts'), keys = (s?: string) => readHome(s).map(o => o.key)
  assert.deepEqual(keys(), HOME.map(([k]) => k)); assert.equal(keys()[0], 'cal')
  const s = 'talk.-map.cal.bucket.memo.kinds.feed.ideas.more'; assert.equal(writeHome(readHome(s)), s); assert.equal(readHome(s)[1].on, false)
  assert.deepEqual(keys('more.cal.bucket.kinds.map.feed.talk.ideas'), ['more', 'cal', 'bucket', 'memo', 'kinds', 'map', 'feed', 'talk', 'ideas']); assert.deepEqual(keys('x.cal.cal.<b>').length, HOME.length)
})

test('내 위치가 보일 때는 넓은 구역으로만 장소를 묻는다', async () => {
  const { coarse, widen, within } = await import('../lib/here.ts'), box = (lat: number, lng: number) => ({ south: lat - .004, west: lng - .002, north: lat + .004, east: lng + .002 })
  const a = widen(box(37.570, 127.030)), b = widen(box(37.579, 127.041))
  assert.deepEqual(a, b, '1km 떨어진 두 사람이 같은 구역을 묻는다'); assert.ok(within(a, { lat: 37.57, lng: 127.03 })); assert.ok(a.north - a.south >= .03 && a.east - a.west >= .03)
  assert.equal(coarse(37.57), coarse(37.579)); assert.ok(Math.abs(coarse(37.57) - 37.57) <= .015)
})

test('사진 넘기기: 한 장씩만, 천천히 끌어도 넘어간다', async () => {
  const { axisOf, nextSlide } = await import('../lib/swipe.ts')
  assert.deepEqual([nextSlide(0, 80, 390, 2700, 3), nextSlide(0, 30, 390, 60, 3), nextSlide(0, 900, 390, 100, 3), nextSlide(0, 30, 390, 900, 3), nextSlide(0, -200, 390, 200, 3), nextSlide(2, 200, 390, 200, 3), nextSlide(1, -200, 390, 200, 3)], [1, 1, 1, 0, 0, 2, 0])
  assert.deepEqual([axisOf(3, 3), axisOf(-12, 4), axisOf(10, 11), axisOf(4, 20)], ['', 'x', 'x', 'y'])
})

test('집에서 보내는 일정: 주소 없이 남기고, 누구 집인지 구분한다', async () => {
  const { atHome, homeName, homeOf, homeTitle, isHome, withHome } = await import('../lib/plan.ts'), { goLink } = await import('../lib/travel.ts')
  assert.deepEqual([homeTitle(''), homeTitle('영화 보기'), homeTitle('집 · 영화 보기')], ['집', '집 · 영화 보기', '집 · 영화 보기'])
  const p = (title: string, o = {}) => ({ id: title, title, day: '', at: null, memo: '', remind: [], mine: true, who: null, place: null, ...o }), A = { id: 'a', name: '린', mine: true, at: { lat: 37.5, lng: 127 } }, B = { id: 'b', name: '하늘', mine: false, at: null as null | { lat: number; lng: number } }
  assert.deepEqual([p('집'), p('집 · 낮잠'), p('낮잠', { home: 'b' }), p('집들이')].map(atHome), [true, true, true, false])
  assert.deepEqual([homeOf(p('집'), [A, B]), homeOf(p('집', { mine: false }), [A, B]), homeOf(p('잠', { home: 'b' }), [A, B]), homeOf(p('카페'), [A, B])].map(h => h?.id), ['a', 'b', 'b', undefined])
  assert.deepEqual([homeName(A, [A, B]), homeName(A, [A])], ['린네 집', '집'])
  const l = withHome([p('집'), p('잠', { home: 'b' })], [A, B]); assert.ok(isHome(l[0].place?.id)); assert.equal(l[1].place, null); assert.ok(isHome(withHome([p('잠', { home: 'b' })], [A, { ...B, at: { lat: 37.4, lng: 127 } }])[0].place?.id))
  assert.ok(goLink({ name: '카페', lat: 37.6, lng: 127.1 }).startsWith('https://map.kakao.com/link/to/'))
})

test('일정 장소의 동네 이름', async () => {
  const { areaOf } = await import('../lib/plan.ts'), a = (address: string | null) => areaOf({ sido: '인천', sigungu: '남동구', address })
  assert.deepEqual([a('인천 남동구 구월동 1130'), a('인천광역시 남동구 예술로 198'), a(null), a('인천 남동구 논현1동 3'), areaOf({ sido: '세종', sigungu: '', address: '세종 한누리대로 3' })], ['인천 남동구 구월동', '인천 남동구', '인천 남동구', '인천 남동구 논현1동', '세종'])
})

test('위치를 모르는 집이 사이에 있으면 앞뒤 이동 시간을 잇지 않는다', async () => {
  const { legsOf, withHome } = await import('../lib/plan.ts'), p = (id: string, title: string, lat?: number) => ({ id, title, day: '', at: null, memo: '', remind: [], mine: true, who: null, place: lat ? { id: 'p' + id, name: title, lat, lng: 127, open: true } : null })
  const l = [p('1', '영화', 37.4), p('2', '집 · 잠'), p('3', '만화카페', 37.5), p('4', '산책'), p('5', '카페', 37.6)], f = (x: typeof l) => legsOf(x).map(y => `${y.a.id}>${y.b.id}`)
  assert.deepEqual(f(l), ['p3>p5']); assert.deepEqual(f(withHome(l, [{ id: 'a', name: '', mine: true, at: { lat: 37.45, lng: 127 } }]) as typeof l), ['p1>home:a', 'home:a>p3', 'p3>p5'])
})

test('새벽 일정은 전날 밤에 이어진다', async () => {
  const { between, gap, nightOf, stage } = await import('../lib/plan.ts'), p = (id: string, day: string, at: string | null) => ({ id, title: id, day, at, memo: '', remind: [], mine: true, who: null, place: null })
  const all = [p('심야', '2027-01-02', '01:00'), p('저녁', '2027-01-01', '19:00'), p('점심', '2027-01-02', '12:00'), p('다섯시', '2027-01-02', '05:00')], n = nightOf(all, '2027-01-01')
  assert.deepEqual(n.map(x => [x.id, !!x.late]), [['저녁', false], ['심야', true]]); assert.equal(gap(n[0], n[1]), '6시간'); assert.equal(between(n[0], n[1]), 360)
  assert.deepEqual(nightOf(all, '2027-01-02').map(x => x.id), ['심야', '다섯시', '점심'])
  assert.deepEqual([n.map(x => stage(n, x, '2027-01-01', '18:00')), n.map(x => stage(n, x, '2027-01-01', '23:00')), n.map(x => stage(n, x, '2027-01-02', '00:30'))], [['on', ''], ['past', 'on'], ['past', 'on']])
})
test('여행 날짜와 다가오는 날', async () => {
  const { nights, tripDays, tripOn } = await import('../lib/trip.ts'), t = { id: 't', title: '부산', start: '2026-12-31', end: '2027-01-02', stay: '', mine: true, memo: null }
  assert.deepEqual([nights(t), nights({ start: 'x' === 'x' ? '2027-01-01' : '', end: '2027-01-01' })], ['2박 3일', '당일']); assert.deepEqual(tripDays(t), ['2026-12-31', '2027-01-01', '2027-01-02']); assert.equal(tripOn([t], '2027-01-02')?.id, 't'); assert.equal(tripOn([t], '2027-01-03'), null)
  const u = upcoming({ since: null, people: [], events: [], trips: [t] }, '2026-12-30'); assert.deepEqual([u[0].trip, u[0].left], ['t', 1])
})
