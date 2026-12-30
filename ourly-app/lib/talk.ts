/** 커뮤니티 글. counts는 골랐거나, 내 글이거나, 투표가 끝났을 때만 온다. 익명이면 author가 비어 있다. */
export type Talk = { id: string; topic: Topic; title: string; body: string; anon: boolean; mine: boolean; hidden: boolean; created_at: string; ends_at: string | null; ended: boolean; author: { id: string; nickname: string; character_key: string } | null; options: string[]; votes: number; notes: number; my: number | null; counts: number[] | null }
export type TalkNote = { id: string; name: string; anon: boolean; writer: boolean; author: string | null; character_key: string | null; body: string; reply_to: string | null; created_at: string; mine: boolean; hidden: boolean }
export const TOPICS = { gift: '선물', date: '데이트', place: '장소', worry: '고민', free: '자유' } as const
export type Topic = keyof typeof TOPICS
export const TALK_PAGE = 20
/** 투표 비율. 아무도 고르지 않았으면 0 */
export const share = (counts: number[], i: number) => { const n = counts.reduce((a, b) => a + b, 0); return n ? Math.round(counts[i] / n * 100) : 0 }
/** 끝나는 때까지 남은 시간 */
export function until(ends: string | null, now = Date.now()) {
  if (!ends) return ''
  const m = Math.ceil((Date.parse(ends) - now) / 60_000)
  return m <= 0 ? '투표 끝' : m < 60 ? `${m}분 남음` : m < 1440 ? `${Math.floor(m / 60)}시간 남음` : `${Math.floor(m / 1440)}일 남음`
}
