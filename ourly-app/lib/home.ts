import type { SupabaseClient } from '@supabase/supabase-js'
import { meters } from './course.ts'

/** 집 위치는 서버로 보내지 않고 이 휴대폰에만 둔다. */
const KEY = 'ourly-home', NEAR = 500
type At = { lat: number; lng: number }
export const getHome = (): At | null => { try { const h = JSON.parse(localStorage.getItem(KEY) ?? 'null'); return h && typeof h.lat === 'number' && typeof h.lng === 'number' ? h : null } catch { return null } }
export const setHome = (h: At | null) => { try { if (h) localStorage.setItem(KEY, JSON.stringify(h)); else localStorage.removeItem(KEY); return true } catch { return false } }
export const nearHome = (h: At | null, list: At[]) => !!h && list.some(p => meters(h, p) <= NEAR)
/** 집 근처를 공개하려 하면 한 번 더 묻는다. 괜찮으면 true. */
export const homeOk = (list: At[]) => !nearHome(getHome(), list) || confirm('집에서 500m 안에 있는 곳이에요. 공개하면 사는 동네가 드러날 수 있어요. 그래도 공개할까요?')
export async function homeOkBy(db: SupabaseClient, place: string | null | undefined) {
  if (!place || !getHome()) return true
  const { data } = await db.from('places').select('lat, lng').eq('id', place).maybeSingle()
  return !data || homeOk([{ lat: Number(data.lat), lng: Number(data.lng) }])
}
