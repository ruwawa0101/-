import { distance, meters } from './course.ts'

type At = { lat: number; lng: number }
type Stop = At & { name: string }
const sea = (a: At) => a.lat < 33.7 // 제주도. 육지와는 길이 이어져 있지 않다.
/** 두 곳 사이 어림 시간(분). 길은 직선보다 1.3배쯤 길다고 보고, 걷기는 한 시간에 4km, 차는 가까울수록 느리게 잡는다. 갈 수 없으면 null */
export function travel(a: At, b: At): { walk: number | null; car: number } | null {
  if (sea(a) !== sea(b)) return null
  const km = meters(a, b) * 1.3 / 1000, round = (n: number) => n > 30 ? Math.round(n / 5) * 5 : Math.max(1, Math.round(n))
  const car = Math.min(km, 10) / 20 + Math.min(Math.max(km - 10, 0), 40) / 45 + Math.max(km - 50, 0) / 90
  return { walk: km <= 4 ? round(km / 4 * 60) : null, car: round(car * 60 + 4) }
}
export const long = (n: number) => n < 60 ? `${n}분` : `${Math.floor(n / 60)}시간${n % 60 ? ` ${n % 60}분` : ''}`
/** 무엇을 타고 갈지. 도보, 대중교통, 차 */
export const WAYS = [['walk', '도보'], ['bus', '대중교통'], ['car', '차']] as const
export type Way = typeof WAYS[number][0]
export type Ways = Record<string, Way>
type Leg = At & { id: string }
const FAR = 10 // 길로 10km가 넘으면 걷는 시간은 보여주지 않는다.
/** 가는 방법마다 걸리는 시간(분). 대중교통은 걷고 기다리는 시간 12분을 더하고, 먼 길은 기차나 고속버스만큼 빠르게 잡는다. */
export function ways(a: At, b: At): { way: Way; min: number }[] {
  const t = travel(a, b), km = meters(a, b) * 1.3 / 1000
  if (!t) return []
  const round = (n: number) => n > 30 ? Math.round(n / 5) * 5 : Math.max(1, Math.round(n)), bus = 12 + (Math.min(km, 30) / 20 + Math.max(km - 30, 0) / 90) * 60
  return [...km <= FAR ? [{ way: 'walk' as const, min: round(km / 4 * 60) }] : [], { way: 'bus' as const, min: round(bus) }, { way: 'car' as const, min: t.car }]
}
export const legKey = (a: Leg, b: Leg) => `${a.id}>${b.id}`
/** 고른 방법. 고르지 않았으면 1.5km까지는 걷고, 더 멀면 차로 간다고 본다. */
export function wayOf(a: Leg, b: Leg, picked: Ways): { way: Way; min: number } | null {
  const l = ways(a, b)
  return l.find(w => w.way === picked[legKey(a, b)]) ?? l.find(w => w.way === (meters(a, b) <= 1500 ? 'walk' : 'car')) ?? null
}
export const wayText = (w: { way: Way; min: number }) => `${WAYS.find(([k]) => k === w.way)![1]} ${long(w.min)}`
/** 고른 방법대로 더한 하루 이동 시간 */
export function dayTotal(l: Leg[], picked: Ways) {
  const n = l.slice(1).flatMap((s, i) => s.id === l[i].id ? [] : [wayOf(l[i], s, picked)])
  return !n.length || n.includes(null) ? '' : `이동 약 ${long(n.reduce((a, x) => a + x!.min, 0))}`
}
/** '걸어서 약 12분 · 차로 약 6분'. 가까우면 걷는 시간만 */
export function travelText(a: At, b: At) {
  const t = travel(a, b)
  if (!t) return '비행기나 배로 가야 해요'
  return [t.walk !== null && `걸어서 약 ${long(t.walk)}`, (t.walk === null || t.walk > 15) && `차로 약 ${long(t.car)}`].filter(Boolean).join(' · ')
}
export const legText = (a: At, b: At) => meters(a, b) < 20 ? '바로 옆이에요' : `${travelText(a, b)} (직선 ${distance(meters(a, b))})`
/** 다음 일정까지 남은 시간보다 이동이 더 걸리는지 */
export const tight = (a: Leg, b: Leg, minutes: number, picked: Ways = {}) => { const w = wayOf(a, b, picked); return !!w && w.min >= minutes }
const spot = (s: Stop) => `${encodeURIComponent(s.name.replace(/[,/]/g, ' '))},${s.lat},${s.lng}`
/** 카카오맵 길찾기 */
export const legLink = (a: Stop, b: Stop, way: Way) => `https://map.kakao.com/link/by/${way === 'bus' ? 'traffic' : way}/${spot(a)}/${spot(b)}`
/** 지금 있는 곳에서 가는 길. 집에서 출발할 때 집 위치를 카카오맵에 넘기지 않으려고 쓴다. */
export const goLink = (b: Stop) => `https://map.kakao.com/link/to/${spot(b)}`
/** 여러 곳을 한 번에 잇는 길. 중간에 다섯 곳까지 들를 수 있어 일곱 곳을 넘으면 만들지 않는다. */
export const routeLink = (l: Stop[]) => l.length < 2 || l.length > 7 ? '' : `https://map.kakao.com/link/by/${l.slice(1).every((s, i) => meters(l[i], s) <= 1500) ? 'walk' : 'car'}/${l.map(spot).join('/')}`
/** 이동 시간을 모두 더한 것. 가까운 곳은 걷고, 먼 곳은 차로 간다고 본다. */
export function total(l: Stop[]) {
  const n = l.slice(1).map((s, i) => { const t = travel(l[i], s); return t && (meters(l[i], s) <= 1500 && t.walk !== null ? t.walk : t.car) })
  return !n.length || n.includes(null) ? '' : `이동 약 ${long(n.reduce<number>((a, x) => a + x!, 0))}`
}
