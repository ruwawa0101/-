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

import { bucketSum, fill, search, type BucketRow, type Note } from '../lib/bucket.ts'
test('버킷: 둘 다 남겨야 채워진다', () => {
  const n = (mine: boolean, visited_on: string, personal = false) => ({ id: visited_on + mine, mine, personal, visited_on, body: 'x' }) as Note
  const a = n(true, '2026-01-01'), b = n(false, '2026-01-01'), own = n(true, '2025-01-01', true)
  assert.deepEqual([[], [a], [b], [a, b], [own], [own, b]].map(x => fill(x, true)), [0, 1, 3, 2, 0, 3])
  assert.equal(fill([own], false), 2)
  const row = (p: object, notes: Note[]) => ({ place: { ends_on: null, visited_on: null, ...p }, notes }) as BucketRow
  assert.deepEqual(bucketSum([row({}, [a, b]), row({}, [b]), row({ ends_on: '2025-12-01' }, []), row({ ends_on: '2025-12-01', visited_on: '2025-11-30' }, [])], true, '2026-01-05'), { all: 3, done: 1, turn: 1 })
})

test('버킷 검색: 이름, 주소, 카테고리, 후기에서 찾는다', () => {
  const row = (id: string, name: string, body = '') => ({ place: { id, name, address: '서울 성동구', category: '카페' }, notes: body ? [{ body }] : [] }) as unknown as BucketRow
  const rows = [row('1', '유리 온실'), row('2', '느린 커피', '창가 자리 최고')], cats = [{ id: 'k', name: '봄에 가기', personal: false, places: ['1'] }]
  const ids = (q: string) => search(rows, cats, q).map(r => r.place.id).join()
  assert.deepEqual(['', '유리온실', '봄에', '창가', '성동 커피', '성동', '없음', '성동 봄에 창가'].map(ids), ['1,2', '1', '1', '2', '2', '1,2', '', ''])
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
