import { addDays, daysBetween, nextYearly } from './dates.ts'
import type { Category, Place } from './place.ts'
import type { Plan } from './plan.ts'

/** 그림 지도에 놓을 자리(%). 가장 많이 모인 동네를 골라 겹치지 않게 놓는다. */
export function spread(places: Place[], max = 7) {
  const close = (a: Place, b: Place) => Math.abs(a.lat - b.lat) < .03 && Math.abs(a.lng - b.lng) < .04
  const crowd = places.map(p => places.filter(o => close(p, o))).sort((a, b) => b.length - a.length)[0] ?? []
  const la = crowd.map(p => p.lat), ln = crowd.map(p => p.lng), s = Math.min(...la), w = Math.min(...ln), h = Math.max(...la) - s, v = Math.max(...ln) - w
  const out: { place: Place; x: number; y: number }[] = []
  for (const place of crowd) {
    const x = v ? 12 + (place.lng - w) / v * 76 : 50, y = h ? 62 - (place.lat - s) / h * 42 : 40
    if (out.length < max && !out.some(o => Math.abs(o.x - x) < 13 && Math.abs(o.y - y) < 25)) out.push({ place, x, y })
  }
  return out
}

/** 짧은 이름과 자료에 적힌 이름들. 장소마다 '서울'과 '서울특별시'가 섞여 있어도 함께 찾는다. */
const LONG: Record<string, string[]> = {
  서울: ['서울특별시'], 경기: ['경기도'], 인천: ['인천광역시'], 강원: ['강원특별자치도', '강원도'], 충북: ['충청북도'], 충남: ['충청남도'], 대전: ['대전광역시'], 세종: ['세종특별자치시'], 전북: ['전북특별자치도', '전라북도'],
  전남광주: ['전남광주통합특별시', '전남', '전라남도', '광주', '광주광역시'], 경북: ['경상북도'], 경남: ['경상남도'], 대구: ['대구광역시'], 울산: ['울산광역시'], 부산: ['부산광역시'], 제주: ['제주특별자치도', '제주도'],
}
export const SIDO = Object.keys(LONG)
export const sidoNames = (short: string) => [short, ...(LONG[short] ?? [])]
export const sidoOf = (address: string) => { const w = address.split(' ')[0]; return SIDO.find(k => sidoNames(k).includes(w)) ?? '' }

/** 주소의 앞 두 마디. '서울 성동구' */
export const area = (p: Pick<Place, 'address'>) => p.address.split(' ').slice(0, 2).join(' ')
/** 다녀온 곳을 시·도와 시·군·구로 묶는다. lost는 주소를 몰라서 묶지 못한 수. */
export function filled(places: Place[]) {
  const out: Record<string, { n: number; towns: Record<string, Place[]> }> = {}; let lost = 0
  for (const p of places) {
    if (!p.visited_on) continue
    const s = sidoOf(p.address), t = p.address.split(' ')[1] || s
    if (!s) { lost++; continue }
    const x = out[s] ??= { n: 0, towns: {} }; x.n++; (x.towns[t] ??= []).push(p)
  }
  return { areas: out, lost }
}
/** 많이 다닐수록 진해지는 색 */
export const shade = (n: number) => n >= 10 ? '#e8658c' : n >= 6 ? '#f58bab' : n >= 3 ? '#fbb3c7' : n ? '#ffd9e2' : '#ffffff'
/** 다음 스탬프 목표 */
export const goal = (n: number) => [1, 5, 10, 20, 30, 50, 100, 200, 500].find(x => x > n) ?? n

const count = <T extends string>(list: T[]) => [...list.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<T, number>())].sort((a, b) => b[1] - a[1])
export function stats(places: Place[], courses: { done_on: string | null }[], today: string, dates: string[] = []) {
  const been = places.filter(p => p.visited_on), days = new Set([...been.map(p => p.visited_on!), ...courses.flatMap(c => c.done_on ?? []), ...dates])
  const months = Array.from({ length: 6 }, (_, i) => {
    const m = +today.slice(0, 4) * 12 + +today.slice(5, 7) - 1 - (5 - i), key = `${Math.floor(m / 12)}-${String(m % 12 + 1).padStart(2, '0')}`
    return [`${m % 12 + 1}월`, [...days].filter(d => d.startsWith(key)).length] as const
  })
  return { days: days.size, been: been.length, month: months[5][1], courses: courses.length, kinds: count<Category>(been.map(p => p.category)), months, town: count(been.map(area).filter(Boolean))[0] ?? null }
}

export type Mark = { title: string; kind: 'plan' | 'day' | 'course' | 'visit'; id?: string; plan?: Plan }
type Source = {
  since: string | null; wed?: string | null; people: { nickname: string; birthday: string | null }[]; events: { id: string; title: string; on_date: string; yearly: boolean }[]
  courses: { title: string; on_date: string | null; done_on: string | null }[]; visits: { name: string; visited_on: string }[]; plans?: Plan[]
}
/** 한 달 달력에 표시할 일. ym은 'YYYY-MM' */
export function monthMarks({ since, wed, people, events, courses, visits, plans = [] }: Source, ym: string) {
  const out: Record<string, Mark[]> = {}, first = `${ym}-01`
  const put = (d: string, m: Mark) => { if (d.startsWith(ym)) (out[d] ??= []).push(m) }
  for (const p of plans) put(p.day, { title: p.title, kind: 'plan', plan: p })
  if (since) {
    const y = nextYearly(since, first)
    if (y > since) put(y, { title: `${+y.slice(0, 4) - +since.slice(0, 4)}주년`, kind: 'day' })
    put(since, { title: '처음 만난 날', kind: 'day' })
    for (let i = 0; i < 31; i++) { const d = addDays(first, i), n = daysBetween(since, d) + 1; if (n > 0 && n % 100 === 0) put(d, { title: `만난 지 ${n}일`, kind: 'day' }) }
  }
  if (wed) { put(wed, { title: '결혼한 날', kind: 'day' }); const y = nextYearly(wed, first); if (y > wed) put(y, { title: `결혼 ${+y.slice(0, 4) - +wed.slice(0, 4)}주년`, kind: 'day' }) }
  for (const p of people) if (p.birthday) put(nextYearly(p.birthday, first), { title: `${p.nickname}의 생일`, kind: 'day' })
  for (const e of events) put(e.yearly ? nextYearly(e.on_date, first) : e.on_date, { title: e.title, kind: 'day', id: e.id })
  for (const c of courses) { const d = c.done_on ?? c.on_date; if (d) put(d, { title: c.title, kind: 'course' }) }
  for (const v of visits) put(v.visited_on, { title: v.name, kind: 'visit' })
  return out
}
export const nextMonth = (ym: string, n: number) => { const m = +ym.slice(0, 4) * 12 + +ym.slice(5) - 1 + n; return `${Math.floor(m / 12)}-${String(m % 12 + 1).padStart(2, '0')}` }
/** 달력 칸. 앞의 빈칸은 ''. */
export const cells = (ym: string) => {
  const first = `${ym}-01`, size = daysBetween(first, `${nextMonth(ym, 1)}-01`)
  return [...Array(new Date(first + 'T00:00:00Z').getUTCDay()).fill(''), ...Array.from({ length: size }, (_, i) => addDays(first, i))] as string[]
}
/** 그날이 있는 한 주. 일요일부터 7일 */
export const weekOf = (d: string) => { const n = new Date(d + 'T00:00:00Z').getUTCDay(); return Array.from({ length: 7 }, (_, i) => addDays(d, i - n)) }
/** 구글 캘린더에 넣을 시각. 끝나는 때는 두 시간 뒤로 잡는다. */
const stamp = (d: string, at: string, more = 0) => new Date(Date.parse(`${d}T${at}:00Z`) + more * 3600e3).toISOString().slice(0, 19).replace(/[-:]/g, '')
export const googleLink = (title: string, d: string, at?: string | null) =>
  `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: title, ...(at ? { dates: `${stamp(d, at)}/${stamp(d, at, 2)}`, ctz: 'Asia/Seoul' } : { dates: `${d.replaceAll('-', '')}/${addDays(d, 1).replaceAll('-', '')}` }) })}`
