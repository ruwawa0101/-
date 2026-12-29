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
const long = (n: number) => n < 60 ? `${n}분` : `${Math.floor(n / 60)}시간${n % 60 ? ` ${n % 60}분` : ''}`
/** '걸어서 약 12분 · 차로 약 6분'. 가까우면 걷는 시간만 */
export function travelText(a: At, b: At) {
  const t = travel(a, b)
  if (!t) return '비행기나 배로 가야 해요'
  return [t.walk !== null && `걸어서 약 ${long(t.walk)}`, (t.walk === null || t.walk > 15) && `차로 약 ${long(t.car)}`].filter(Boolean).join(' · ')
}
export const legText = (a: At, b: At) => meters(a, b) < 20 ? '바로 옆이에요' : `${travelText(a, b)} (직선 ${distance(meters(a, b))})`
/** 다음 일정까지 남은 시간보다 이동이 더 걸리는지 */
export const tight = (a: At, b: At, minutes: number) => { const t = travel(a, b); return !!t && Math.min(t.walk ?? Infinity, t.car) >= minutes }
const spot = (s: Stop) => `${encodeURIComponent(s.name.replace(/[,/]/g, ' '))},${s.lat},${s.lng}`
/** 카카오맵 길찾기. 1.5km까지는 걷기, 더 멀면 대중교통이다. */
export const legLink = (a: Stop, b: Stop) => `https://map.kakao.com/link/by/${meters(a, b) <= 1500 ? 'walk' : 'traffic'}/${spot(a)}/${spot(b)}`
/** 여러 곳을 한 번에 잇는 길. 중간에 다섯 곳까지 들를 수 있어 일곱 곳을 넘으면 만들지 않는다. */
export const routeLink = (l: Stop[]) => l.length < 2 || l.length > 7 ? '' : `https://map.kakao.com/link/by/${l.slice(1).every((s, i) => meters(l[i], s) <= 1500) ? 'walk' : 'car'}/${l.map(spot).join('/')}`
/** 이동 시간을 모두 더한 것. 가까운 곳은 걷고, 먼 곳은 차로 간다고 본다. */
export function total(l: Stop[]) {
  const n = l.slice(1).map((s, i) => { const t = travel(l[i], s); return t && (meters(l[i], s) <= 1500 && t.walk !== null ? t.walk : t.car) })
  return !n.length || n.includes(null) ? '' : `이동 약 ${long(n.reduce<number>((a, x) => a + x!, 0))}`
}
