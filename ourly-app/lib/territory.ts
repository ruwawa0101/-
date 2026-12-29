import { COLORS } from './look.ts'

export type Team = { name: string; character_key?: string; duo: boolean; ours: boolean; state: 'open' | 'anon' | 'blocked' | 'gone'; hue?: number; flag?: number; mark?: number; who?: string | null; avatar?: string | null; frame?: number; tier?: number }
export type Spot = { region: string; owner: Team; since: string }
export type Region = {
  owner: Team | null; since: string | null; top: number; mine: { score: number; visits: number; likes: number; rank: number } | null
  ranks: (Team & { score: number; rank: number; holds: boolean })[]; month: (Team & { score: number; rank: number })[]; log: (Team & { at: string; region: string })[]; towns: { region: string; owner: Team }[]
}
export type Mine = { owned: { region: string; since: string }[]; times: number; visits: number; likes: number; recent: { name: string; day: string; area: string }[] }
const HUES = ['#f9b8b0', '#b7d0b2', '#b0c3e8', '#d8c7e8', '#bfe0d6', '#f3cda0', '#f5b9cc', '#c9d18f']
/** 고른 색이 있으면 그 색, 없으면 우리는 노란색. 이름을 숨긴 팀은 회색. */
export const paint = (t: Team | null | undefined) => !t ? '#ffffff' : t.flag ? COLORS[t.flag] : t.ours ? '#fbd98a' : t.state === 'open' ? HUES[t.hue ?? 0] : '#d9d0d3'
/** 주인이 되려면 방문 인증이 몇 곳 더 필요한지 */
export const need = (top: number, mine: number) => Math.floor((top - mine) / 10) + 1
export const day = (at: string) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date(at))
