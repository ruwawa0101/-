import type { Place } from './place'

/** personal: 연결 전에 혼자 쓴 후기. 상대방에게 보이지 않는다. */
export type Note = { id: string; mine: boolean; personal: boolean; visited_on: string; body: string }
export type BucketRow = { place: Place; notes: Note[] }
/** 0 아직, 1 내 후기만, 2 완성, 3 상대방 후기만 */
export type Fill = 0 | 1 | 2 | 3

export const fill = (notes: Note[], linked: boolean): Fill => {
  const mine = notes.some(n => n.mine && !(linked && n.personal)), other = notes.some(n => !n.mine)
  return linked ? (mine ? (other ? 2 : 1) : other ? 3 : 0) : mine ? 2 : 0
}

/** 목록에 보일 곳. 가지 못한 채 끝난 팝업은 뺀다. */
export const inBucket = (r: BucketRow, today: string) => !r.place.ends_on || r.place.ends_on >= today || !!r.place.visited_on || r.notes.length > 0
export const bucketSum = (rows: BucketRow[], linked: boolean, today: string) => {
  const f = rows.filter(r => inBucket(r, today)).map(r => fill(r.notes, linked))
  return { all: f.length, done: f.filter(x => x === 2).length, turn: f.filter(x => x === 3).length }
}

/** personal: 연결 전에 혼자 만든 카테고리. */
export type Category = { id: string; name: string; personal: boolean; places: string[] }
export const MAX_CATEGORIES = 20
const flat = (s: string) => s.toLowerCase().replace(/\s/g, '')
/** 장소 이름, 주소, 종류, 카테고리 이름, 후기에서 찾는다. 낱말을 여러 개 쓰면 모두 맞는 곳만 고른다. */
export const search = (rows: BucketRow[], cats: Category[], q: string) => {
  const words = q.split(/\s+/).map(flat).filter(Boolean)
  return rows.filter(({ place: p, notes }) => {
    const text = flat([p.name, p.address, p.category, ...cats.filter(c => c.places.includes(p.id)).map(c => c.name), ...notes.map(n => n.body)].join('|'))
    return words.every(w => text.includes(w))
  })
}
