import type { Place } from './place'

/** personal: 연결 전에 혼자 쓴 후기. 상대방에게 보이지 않는다. */
export type Note = { id: string; mine: boolean; personal: boolean; visited_on: string; body: string }
/** title: 우리가 붙인 이름. 있으면 '이름 (장소)'로 보인다. */
export type BucketRow = { place: Place; notes: Note[]; title: string | null }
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
export type Category = { id: string; name: string; personal: boolean; hidden: boolean; places: string[]; todos: string[] }
export const MAX_CATEGORIES = 20

/** 장소가 없어도 되는 버킷. personal: 연결 전에 혼자 적은 것. checks: 한 사람이 하나씩 누른 '했어요'. */
export type Todo = { id: string; title: string; personal: boolean; checks: { mine: boolean; day: string }[] }
/** 연결 중이면 둘 다 눌러야 완성이다. 나만 보는 할 일은 나만 누르면 된다. */
export const todoFill = (t: Todo, linked: boolean): Fill => {
  const mine = t.checks.some(c => c.mine), other = t.checks.some(c => !c.mine)
  return linked && !t.personal ? (mine ? (other ? 2 : 1) : other ? 3 : 0) : mine ? 2 : 0
}

/** 버킷 하나. 장소와 할 일을 한 목록에서 다룬다. */
export type Item = { id: string; todo?: Todo; row?: BucketRow; name: string; spot: string; kind: string; state: Fill; cats: string[]; text: string }
const flat = (s: string) => s.toLowerCase().replace(/\s/g, '')
export const toItems = (rows: BucketRow[], todos: Todo[], cats: Category[], linked: boolean, today: string, label: (key: string) => string = k => k): Item[] => {
  const make = (x: Omit<Item, 'text' | 'cats'>, key: 'places' | 'todos', more: string[]) => {
    const mine = cats.filter(c => c[key].includes(x.id))
    return { ...x, cats: mine.map(c => c.id), text: flat([x.name, x.spot, x.kind, ...mine.map(c => c.name), ...more].join('|')) }
  }
  return [...rows.filter(r => inBucket(r, today)).map(r => make({ id: r.place.id, row: r, name: r.title ?? r.place.name, spot: r.title ? r.place.name : '', kind: label(r.place.category), state: fill(r.notes, linked) }, 'places', [r.place.address, ...r.notes.map(n => n.body)])),
    ...todos.map(t => make({ id: t.id, todo: t, name: t.title, spot: '', kind: '할 일', state: todoFill(t, linked) }, 'todos', []))]
}
/** 이름, 장소, 주소, 종류, 카테고리 이름, 후기에서 찾는다. 낱말을 여러 개 쓰면 모두 맞는 것만 고른다. */
export const search = (items: Item[], q: string) => { const words = q.split(/\s+/).map(flat).filter(Boolean); return items.filter(i => words.every(w => i.text.includes(w))) }
export const itemSum = (items: { state: Fill }[]) => ({ all: items.length, done: items.filter(i => i.state === 2).length, turn: items.filter(i => i.state === 3).length })
/** 둘이 각각 몇 개 채웠는지. 나만 보는 할 일은 함께 채우는 것이 아니라서 뺀다. */
export const eachSum = (items: Item[]) => { const l = items.filter(i => !i.todo?.personal); return { all: l.length, mine: l.filter(i => i.state === 1 || i.state === 2).length, other: l.filter(i => i.state === 2 || i.state === 3).length, solo: items.length - l.length } }

export type Goal = { id: string; title: string; day: string; done: boolean }
/** 목표 날짜까지 남은 날 */
export const left = (g: Pick<Goal, 'day'>, today: string) => { const n = Math.round((Date.parse(g.day) - Date.parse(today)) / 86_400_000); return n > 0 ? `D-${n}` : n ? `${-n}일 지남` : '오늘' }
