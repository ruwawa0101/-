import type { Place } from './place'

export const MAX_STOPS = 10
export type Course = { id: string; title: string; on_date: string | null; done_on: string | null; version: number; mine: boolean; is_public: boolean; waiting: boolean; hidden: boolean; memo: string; cost: number | null; vibes: string[]; can_ok: boolean; stops: Place[] }
/** 모두에게 공개된 코스. 다녀온 날짜는 들어 있지 않다. */
export type PublicCourse = { id: string; title: string; memo: string; cost: number | null; vibes: string[]; who: string; tier: number; nickname: string; character_key: string; face: { avatar: string | null; frame: number }; team: { name: string; avatar: string | null; frame: number } | null; ours: boolean; picked: boolean; can_pick: boolean; likes: number; liked: boolean; copies: number; copied: boolean; average: number | null; reviews: number; stops: Place[] }

type At = { lat: number; lng: number }
/** 두 곳의 직선거리(m). 데이터베이스의 계산과 같은 식이다. */
export const meters = (a: At, b: At) =>
  111320 * Math.hypot(a.lat - b.lat, (a.lng - b.lng) * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180))
export const length = (stops: At[]) => stops.slice(1).reduce((n, s, i) => n + meters(stops[i], s), 0)
export const distance = (m: number) => (m < 995 ? `${Math.round(m / 10) * 10}m` : `${(m / 1000).toFixed(1)}km`)

export function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list
  const out = [...list]
  out.splice(to, 0, ...out.splice(from, 1))
  return out
}
/** 가는 날에 갈 수 없는 이유. 날짜를 정하지 않았으면 오늘을 기준으로 본다. */
export function problem(p: Place, day: string): string {
  const d = (s: string) => `${+s.slice(5, 7)}월 ${+s.slice(8)}일`
  if (p.closed) return '문을 닫은 곳이에요'
  if (p.ends_on && p.ends_on < day) return `${d(p.ends_on)}에 끝나는 곳이에요`
  if (p.starts_on && p.starts_on > day) return `${d(p.starts_on)}에 시작해요`
  return ''
}
export const shareText = (c: Pick<Course, 'title' | 'on_date' | 'stops'>, when = '') =>
  [c.title + (when ? ` (${when})` : ''), ...c.stops.map((s, i) => `${i + 1}. ${s.name}${s.address ? ` · ${s.address}` : ''}${s.link ? `\n   ${s.link}` : ''}`)].join('\n')
