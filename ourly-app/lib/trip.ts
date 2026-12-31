import { addDays, daysBetween } from './dates.ts'

export type Trip = { id: string; title: string; start: string; end: string; stay: string; mine: boolean; memo: { id: string; body: string } | null }
/** 그날 하고 있는 여행 */
export const tripOn = (l: Trip[], day: string) => l.find(t => t.start <= day && day <= t.end) ?? null
/** '1박 2일', 하루면 '당일' */
export const nights = (t: Pick<Trip, 'start' | 'end'>) => { const n = daysBetween(t.start, t.end); return n ? `${n}박 ${n + 1}일` : '당일' }
export const tripDays = (t: Pick<Trip, 'start' | 'end'>) => Array.from({ length: daysBetween(t.start, t.end) + 1 }, (_, i) => addDays(t.start, i))
