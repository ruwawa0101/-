import { addDays } from './dates.ts'
import { withThumbs } from './feed.ts'
import type { SupabaseClient } from '@supabase/supabase-js'

/** 데이트 일정. at이 비어 있으면 하루 종일이다. */
export type Plan = { id: string; title: string; day: string; at: string | null; memo: string; remind: number[]; photos?: string[]; home?: string | null; late?: boolean; mine: boolean; who: string | null; place: { id: string; name: string; lat: number; lng: number; open: boolean; kind?: string; area?: string } | null }
/** 그날 코스 공개 예약. done이면 공개했고, short면 장소가 모자라 공개하지 않았다. */
export type Share = { day: string; after: number; title: string; state: 'wait' | 'done' | 'short'; course: string | null }
/** [몇 분 전, 이름, 시간을 정했을 때만, 시간을 비웠을 때만] */
export const REMIND: { n: number; name: string; for?: 'time' | 'day' }[] = [{ n: 10080, name: '일주일 전' }, { n: 4320, name: '3일 전' }, { n: 1440, name: '하루 전' }, { n: 180, name: '3시간 전', for: 'time' }, { n: 60, name: '1시간 전', for: 'time' }, { n: 30, name: '30분 전', for: 'time' }, { n: 0, name: '당일 아침', for: 'day' }]
export const reminds = (at: string) => REMIND.filter(r => !r.for || (r.for === 'time') === !!at)
/** 다녀온 날부터 며칠 뒤에 공개할지 */
export const LATER = [[0, '바로'], [3, '3일 뒤'], [7, '일주일 뒤'], [30, '한 달 뒤']] as const
/** 그날 코스를 며칠 뒤에 공개할지 */
export const DAYS = [[3, '3일 뒤'], [7, '일주일 뒤'], [30, '한 달 뒤']] as const
/** '19:30' → '오후 7:30' */
export const clock = (at: string) => `${+at.slice(0, 2) < 12 ? '오전' : '오후'} ${+at.slice(0, 2) % 12 || 12}:${at.slice(3, 5)}`
export const ourPlans = async (db: SupabaseClient) => ((await db.rpc('our_plans')).data ?? []) as Plan[]
const mins = (at: string) => +at.slice(0, 2) * 60 + +at.slice(3, 5)
/** 시간 순서. 시간을 정하지 않은 일정은 맨 뒤에 둔다. */
export const inTime = <T extends { at: string | null }>(list: T[]) => [...list].sort((a, b) => (a.at ?? '99').localeCompare(b.at ?? '99'))
type At = { at: string | null; late?: boolean }
/** 새벽 5시 전. 전날 밤 데이트에 이어지는 것으로 본다. */
export const DAWN = '05:00'
export const isDawn = (at: string | null) => !!at && at < DAWN
/** 그날 일정에 다음 날 새벽 일정을 이어 붙인다. */
export const nightOf = (all: Plan[], day: string): Plan[] => [...inTime(all.filter(p => p.day === day)), ...inTime(all.filter(p => p.day === addDays(day, 1) && isDawn(p.at))).map(p => ({ ...p, late: true }))]
/** 두 일정 사이 분. 다음 날 새벽 일정이면 하루를 더한다. */
export const between = (a: At, b: At) => mins(b.at!) + (b.late ? 1440 : 0) - mins(a.at!) - (a.late ? 1440 : 0)
/** 두 일정 사이. '1시간 30분' */
export const gap = (a: At, b: At) => { const n = between(a, b), h = Math.floor(n / 60), m = n % 60; return n <= 0 ? '' : [h && `${h}시간`, m && `${m}분`].filter(Boolean).join(' ') }
/** 이어서 잡을 때 먼저 넣어둘 시간. 두 시간 뒤가 자정을 넘으면 비워둔다. */
export const nextAt = (at: string | null) => { if (!at) return ''; const n = mins(at) + 120; return n < 1440 ? `${String(Math.floor(n / 60)).padStart(2, '0')}:${at.slice(3, 5)}` : '' }
/** 지난 일정은 past, 오늘 바로 다음 일정은 on */
export const stage = (list: Plan[], p: Plan, today: string, now: string) => p.day < today ? 'past' : (p.day > today && !p.late) || !p.at ? '' : p.day === today && p.at < now ? 'past' : [...inTime(list.filter(x => !x.late)), ...list.filter(x => x.late)].find(x => x.at && (x.day > today || (x.day === today && x.at >= now)))?.id === p.id ? 'on' : ''

/** 두 사람의 집. at은 이동 시간을 셀 때만 쓰는 대략적인 위치이고, 정하지 않았으면 비어 있다. */
export type Home = { id: string; name: string; mine: boolean; at: { lat: number; lng: number } | null }
export const homeId = (h: Home) => `home:${h.id}`
export const isHome = (id?: string) => !!id?.startsWith('home:')
export const homeName = (h: Home, all: Home[]) => all.length > 1 ? `${h.name}네 집` : '집'
/** 집에서 보내는 일정. 주소가 없어서 공개 코스에 들어갈 수 없다. 예전에는 이름을 '집 · 낮잠'처럼 남겼다. */
export const atHome = (p: Pick<Plan, 'title' | 'place' | 'home'>) => !p.place && (!!p.home || /^집( · .*)?$/.test(p.title))
export const homeTitle = (title: string) => { const t = title.trim().replace(/^집( · )?$/, ''); return !t ? '집' : t.startsWith('집 · ') ? t : `집 · ${t}`.slice(0, 40) }
/** 어느 집인지. 예전 일정은 잡은 사람의 집으로 본다. */
export const homeOf = (p: Plan, homes: Home[]) => atHome(p) ? homes.find(h => p.home ? h.id === p.home : h.mine === p.mine) ?? null : null
/** 집의 위치를 화면에서만 붙인다. */
export const withHome = (list: Plan[], homes: Home[]) => list.map(p => { const h = homeOf(p, homes); return h?.at ? { ...p, place: { id: homeId(h), name: homeName(h, homes), open: false, ...h.at } } : p })

/** '인천 남동구 구월동'. 주소에 동이 적혀 있지 않으면 구까지만 */
export const areaOf = (p: { sido: string | null; sigungu: string | null; address: string | null }) => {
  const dong = (p.address ?? '').split(p.sigungu || '\n')[1]?.trim().split(/[\s,]+/)[0] ?? ''
  return [p.sido, p.sigungu, /^[가-힣]+\d*(동|읍|면)$/.test(dong) && dong].filter(Boolean).join(' ')
}
/** 일정의 장소에 종류와 동네를 붙인다. */
export async function withSpots(db: SupabaseClient, plans: Plan[]): Promise<Plan[]> {
  const ids = [...new Set(plans.flatMap(p => p.place?.id ?? []))]
  if (!ids.length) return plans
  const { data } = await db.from('places').select('id, category, sido, sigungu, address').in('id', ids.slice(-150)), m = new Map((data ?? []).map(x => [x.id as string, x]))
  return plans.map(p => { const x = p.place && m.get(p.place.id); return x ? { ...p, place: { ...p.place!, kind: x.category, area: areaOf(x) } } : p })
}

type Spot = NonNullable<Plan['place']>
/** 시간 순서로 이어지는 구간. 위치를 모르는 집이 사이에 있으면 앞뒤를 잇지 않는다. key는 도착하는 일정 */
export function legsOf(list: Plan[]): { key: string; a: Spot; b: Spot }[] {
  const out: { key: string; a: Spot; b: Spot }[] = []; let a: Spot | null = null
  for (const p of list) { if (atHome(p)) a = null; else if (p.place) { if (a && a.id !== p.place.id) out.push({ key: p.id, a, b: p.place }); a = p.place } }
  return out
}
/** 일정에서 빠진 사진 파일을 지운다. 실패하면 다음에 다시 한다. */
export async function sweep(db: SupabaseClient) {
  const { data } = await db.rpc('photo_trash'), l = (data ?? []) as string[]
  if (!l.length) return
  await db.storage.from('photos').remove(withThumbs(l)); await db.rpc('photo_trash')
}
