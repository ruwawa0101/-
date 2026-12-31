const DAY = 86_400_000
const num = (s: string) => Date.parse(s + 'T00:00:00Z')
const str = (n: number) => new Date(n).toISOString().slice(0, 10)

/** 한국 시간 기준 오늘 (YYYY-MM-DD). 서버가 어느 나라에 있어도 같다. */
export const today = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
export const daysBetween = (from: string, to: string) => Math.round((num(to) - num(from)) / DAY)
export const addDays = (d: string, n: number) => str(num(d) + n * DAY)
/** 만난 날을 1일로 센다. */
export const dayCount = (since: string, on: string) => daysBetween(since, on) + 1

const leap = (y: number) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0
/** 해마다 돌아오는 날. 2월 29일은 평년에 2월 28일로 챙긴다. */
export function nextYearly(d: string, from: string): string {
  const at = (y: number) => `${y}-${d.slice(5) === '02-29' && !leap(y) ? '02-28' : d.slice(5)}`
  const y = Math.max(+from.slice(0, 4), +d.slice(0, 4))
  return at(y) >= from ? at(y) : at(y + 1)
}

export type Upcoming = { id?: string; course?: string; bucket?: string; plan?: string; trip?: string; at?: string | null; title: string; date: string; left: number }
type Source = {
  since: string | null
  wed?: string | null
  people: { nickname: string; birthday: string | null }[]
  events: { id: string; title: string; on_date: string; yearly: boolean }[]
  courses?: { id: string; title: string; on_date: string }[]
  plans?: { id: string; title: string; day: string; at: string | null }[]
  goals?: { id: string; title: string; day: string; done: boolean }[]
  trips?: { id: string; title: string; start: string; end: string }[]
}

export function upcoming({ since, wed, people, events, courses = [], goals = [], plans = [], trips = [] }: Source, from: string): Upcoming[] {
  const out: Omit<Upcoming, 'left'>[] = []
  if (since && since <= from) {
    const n = Math.ceil(dayCount(since, from) / 100) * 100
    out.push({ title: `만난 지 ${n}일`, date: addDays(since, n - 1) }, { title: `만난 지 ${n + 100}일`, date: addDays(since, n + 99) })
    let y = nextYearly(since, from)
    if (y === since) y = nextYearly(since, addDays(since, 1))
    out.push({ title: `${+y.slice(0, 4) - +since.slice(0, 4)}주년`, date: y })
  }
  // 결혼한 날. 아직 오지 않았으면 결혼식까지 남은 날을 센다.
  if (wed) out.push(wed >= from ? { title: '결혼식', date: wed } : { title: `결혼 ${+nextYearly(wed, from).slice(0, 4) - +wed.slice(0, 4)}주년`, date: nextYearly(wed, from) })
  for (const p of people) if (p.birthday) out.push({ title: `${p.nickname}의 생일`, date: nextYearly(p.birthday, from) })
  for (const e of events) {
    const date = e.yearly ? nextYearly(e.on_date, from) : e.on_date
    if (date >= from) out.push({ id: e.id, title: e.title, date })
  }
  for (const c of courses) if (c.on_date >= from) out.push({ course: c.id, title: c.title, date: c.on_date })
  for (const g of goals) if (!g.done && g.day >= from) out.push({ bucket: g.id, title: `버킷 '${g.title}'`, date: g.day })
  for (const t of trips) if (t.start >= from) out.push({ trip: t.id, title: t.title, date: t.start })
  for (const p of plans) if (p.day >= from) out.push({ plan: p.id, title: p.title, date: p.day, at: p.at })
  return out.map(e => ({ ...e, left: daysBetween(from, e.date) })).sort((a, b) => a.left - b.left || (a.at ?? '').localeCompare(b.at ?? ''))
}

export const korean = (d: string) =>
  `${+d.slice(5, 7)}월 ${+d.slice(8)}일 (${'일월화수목금토'[new Date(num(d)).getUTCDay()]})`

/** 남의 기록에는 달까지만 보인다. */
export const monthOf = (d: string) => `${+d.slice(0, 4)}년 ${+d.slice(5, 7)}월`

/** 방금, 5분 전, 3시간 전, 2일 전. 일주일이 넘으면 날짜로. */
export function ago(at: string, now = Date.now()) {
  const m = Math.floor((now - Date.parse(at)) / 60_000)
  return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : m < 10_080 ? `${Math.floor(m / 1440)}일 전` : korean(today(new Date(at)))
}
