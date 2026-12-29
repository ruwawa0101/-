import type { SupabaseClient } from '@supabase/supabase-js'

/** 데이트 일정. at이 비어 있으면 하루 종일이다. */
export type Plan = { id: string; title: string; day: string; at: string | null; memo: string; remind: number[]; open_after: number | null; mine: boolean; who: string | null; place: { id: string; name: string } | null }
/** [몇 분 전, 이름, 시간을 정했을 때만, 시간을 비웠을 때만] */
export const REMIND: { n: number; name: string; for?: 'time' | 'day' }[] = [{ n: 10080, name: '일주일 전' }, { n: 4320, name: '3일 전' }, { n: 1440, name: '하루 전' }, { n: 180, name: '3시간 전', for: 'time' }, { n: 60, name: '1시간 전', for: 'time' }, { n: 30, name: '30분 전', for: 'time' }, { n: 0, name: '당일 아침', for: 'day' }]
export const reminds = (at: string) => REMIND.filter(r => !r.for || (r.for === 'time') === !!at)
/** 다녀온 날부터 며칠 뒤에 공개할지 */
export const LATER = [[0, '바로'], [3, '3일 뒤'], [7, '일주일 뒤'], [30, '한 달 뒤']] as const
/** '19:30' → '오후 7:30' */
export const clock = (at: string) => `${+at.slice(0, 2) < 12 ? '오전' : '오후'} ${+at.slice(0, 2) % 12 || 12}:${at.slice(3, 5)}`
export const ourPlans = async (db: SupabaseClient) => ((await db.rpc('our_plans')).data ?? []) as Plan[]
