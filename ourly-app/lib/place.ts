import type { Facts } from './facts'
/** 카테고리의 열쇠. 이름과 색은 lib/kinds에서 찾는다. */
export type Category = string

export type Place = {
  id: string; name: string; category: Category; address: string; lat: number; lng: number; link: string
  starts_on: string | null; ends_on: string | null; is_public: boolean; closed: boolean; ours: boolean; saved: boolean; visited_on: string | null; checked: boolean
}
export type Similar = { id: string; name: string; category: string; address: string; meters: number; same_link: boolean }

const HOSTS = {
  naver: ['naver.me', 'map.naver.com', 'm.map.naver.com', 'place.naver.com', 'm.place.naver.com'],
  kakao: ['map.kakao.com', 'm.map.kakao.com', 'place.map.kakao.com', 'kko.kakao.com', 'kko.to'],
}
export type MapApp = keyof typeof HOSTS
const appOf = (url: string): MapApp | null => {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' && !u.username && !u.port ? (Object.keys(HOSTS) as MapApp[]).find(k => HOSTS[k].includes(u.hostname)) ?? null : null
  } catch { return null }
}
/** 공유한 글에서 지도 링크만 골라낸다. 비어 있으면 '', 쓸 수 없는 링크면 null. 이름이나 주소는 가져오지 않는다. */
export function mapLink(input: string): string | null {
  const s = input.trim()
  if (!s) return ''
  const found = s.match(/https?:\/\/[^\s<>"']+/)?.[0] ?? (/^[a-z.]+\/\S+$/i.test(s) ? `https://${s}` : '')
  const url = found.replace(/^http:/, 'https:')
  return appOf(url) && url.length <= 400 ? url : null
}
/** 등록한 링크가 있으면 그 장소로, 없으면 이름으로 찾는 화면으로 연다. */
export function openLinks(p: Pick<Place, 'name' | 'address' | 'link'>): Record<MapApp, string> {
  const q = encodeURIComponent([p.name, p.address.split(' ').slice(0, 2).join(' ')].filter(Boolean).join(' '))
  const out = { naver: `https://map.naver.com/p/search/${q}`, kakao: `https://map.kakao.com/link/search/${q}` }
  const app = appOf(p.link)
  if (app) out[app] = p.link
  return out
}

/** 화면에서 가까운 점끼리 묶는다. 칸 크기는 화면 픽셀이다. */
export function cluster<T>(points: { x: number; y: number; item: T; alone?: boolean }[], size = 56) {
  const cells = new Map<string, { x: number; y: number; items: T[] }>(), out: { x: number; y: number; items: T[] }[] = []
  for (const p of points) {
    if (p.alone) { out.push({ x: p.x, y: p.y, items: [p.item] }); continue }
    const k = `${Math.floor(p.x / size)}|${Math.floor(p.y / size)}`, c = cells.get(k)
    if (!c) { cells.set(k, { x: p.x, y: p.y, items: [p.item] }); continue }
    const n = c.items.push(p.item)
    c.x += (p.x - c.x) / n; c.y += (p.y - c.y) / n
  }
  return [...cells.values(), ...out]
}

export type Stars = Record<string, [number, number]>
export type Filter = { room: '' | 'in' | 'out'; price: number; park: boolean; pet: boolean; been: '' | 'yes' | 'no' | 'saved'; star: 0 | 3 | 4 | 4.5; km: 0 | 1 | 3 | 10; sort: '' | 'star' | 'near' }
export const NO_FILTER: Filter = { room: '', price: 0, park: false, pet: false, been: '', star: 0, km: 0, sort: '' }
/** 지도와 목록에서 골라보기. at은 지도 가운데, far는 두 자리 사이 거리(m). */
export function sift(list: Place[], f: Filter, stars: Stars, at: { lat: number; lng: number } | null, far: (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => number, facts: Record<string, Facts> = {}) {
  const fit = (x: Facts | undefined) => (!f.room || x?.room === f.room) && (!f.price || (!!x?.price && x.price <= f.price)) && (!f.park || !!x?.park) && (!f.pet || !!x?.pet)
  const out = list.filter(p => fit(facts[p.id]) && (f.been === '' || (f.been === 'yes' ? !!p.visited_on : f.been === 'no' ? !p.visited_on : p.saved)) && (!f.star || (stars[p.id]?.[0] ?? 0) >= f.star) && (!f.km || !at || far(at, p) <= f.km * 1000))
  if (f.sort === 'star') return out.sort((a, b) => (stars[b.id]?.[0] ?? 0) - (stars[a.id]?.[0] ?? 0) || (stars[b.id]?.[1] ?? 0) - (stars[a.id]?.[1] ?? 0))
  return f.sort === 'near' && at ? out.sort((a, b) => far(at, a) - far(at, b)) : out
}
