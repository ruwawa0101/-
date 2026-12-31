import type { SupabaseClient } from '@supabase/supabase-js'
import { addDays, korean } from './dates.ts'
import { signPhotos } from './feed.ts'
import { atHome, clock, inTime, type Plan } from './plan.ts'

/** 인터넷이 없을 때 볼 가까운 일정과 표. 이 휴대폰에만 두고, 지난 것은 지운다. public/offline.html이 같은 이름을 쓴다. */
const BOX = 'ourly-tix', DATA = '/offline/data.json', pic = (p: string) => `/offline/i/${encodeURIComponent(p)}`
export const nearPlans = (plans: Plan[], today: string) => inTime(plans.filter(p => p.day >= addDays(today, -1) && p.day <= addDays(today, 7))).sort((a, b) => a.day.localeCompare(b.day)).slice(0, 40)
export async function keepTix(db: SupabaseClient, plans: Plan[], today: string) {
  if (!('caches' in window)) return
  const l = nearPlans(plans, today), box = await caches.open(BOX), want = l.flatMap(p => p.photos ?? []).slice(0, 25), have = new Set((await box.keys()).map(r => new URL(r.url).pathname))
  for (const k of have) if (k !== DATA && !want.some(p => pic(p) === k)) await box.delete(k)
  await box.put(DATA, new Response(JSON.stringify(l.map(p => ({ day: korean(p.day), at: p.at ? clock(p.at) : '시간 미정', title: p.title, place: p.place && !atHome(p) ? p.place.name : '', memo: p.memo, pics: (p.photos ?? []).filter(x => want.includes(x)).map(pic) }))), { headers: { 'content-type': 'application/json' } }))
  const miss = want.filter(p => !have.has(pic(p)))
  if (!miss.length) return
  const urls = await signPhotos(db, miss)
  for (const p of miss) if (urls[p]) try { const r = await fetch(urls[p]); if (r.ok) await box.put(pic(p), new Response(await r.blob(), { headers: { 'content-type': 'image/jpeg' } })) } catch { /* 다음에 열 때 다시 받는다 */ }
}
export const dropTix = async () => { try { await caches.delete(BOX) } catch { /* 저장한 것이 없다 */ } }
