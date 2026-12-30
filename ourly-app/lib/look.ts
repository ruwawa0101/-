import type { SupabaseClient } from '@supabase/supabase-js'
import { signPhotos } from './feed.ts'

export type Look = { avatar: string | null; cover: string | null; bio: string; frame: number; theme: number; flag: number }
export type Links = { ig: string; yt: string }
/** 둘이 함께 쓰는 우리 프로필 */
export type Team = Omit<Look, 'flag'> & Links & { name: string; shown: boolean; ask?: boolean }
export const TEAM_COLS = 'name, bio, avatar, cover, frame, theme, shown, ig, yt'
export const COLORS = ['', '#f58bab', '#f5c04f', '#8fb0f2', '#a98be0', '#86c08a', '#f3b188'], COLOR_NAMES = ['없음', '분홍', '노랑', '하늘', '보라', '초록', '살구']
/** 글자는 어두운 갈색이라 어느 배경에서도 읽히는 밝은 색만 쓴다. */
export const THEMES: [string, string][] = [['기본', 'linear-gradient(135deg,#ffd8df,#fff0cf 55%,#dfe8fb)'], ['벚꽃', 'linear-gradient(135deg,#ffe3ec,#ffc9da)'], ['노을', 'linear-gradient(135deg,#ffe0b8,#ffb9b0)'], ['바다', 'linear-gradient(135deg,#d6ecff,#b3d3f7)'], ['숲', 'linear-gradient(135deg,#e6f3d3,#bfdcae)'], ['라벤더', 'linear-gradient(135deg,#efe4ff,#d3c2f2)'],
  ['화이트', 'linear-gradient(135deg,#ffffff,#f3f1f2)'], ['크림', 'linear-gradient(135deg,#fdf8ef,#f1e6d6)'], ['그레이', 'linear-gradient(135deg,#f0f0f3,#d9dae0)'], ['민트', 'linear-gradient(135deg,#d9f5ea,#aee0cd)'], ['레몬', 'linear-gradient(135deg,#fff6cf,#ffe48f)'], ['피치', 'linear-gradient(135deg,#ffe9dc,#ffcab0)'], ['장미', 'linear-gradient(135deg,#ffdfe4,#f5a9b8)'], ['하늘', 'linear-gradient(135deg,#e8f6ff,#c4e2ff 55%,#e9ddff)'], ['무지개', 'linear-gradient(135deg,#ffd9e0,#fff0c9 35%,#d9f3dd 65%,#d6e4ff)'], ['포도', 'linear-gradient(135deg,#f6dcf1,#d9b6e6)']]
export type Face = { url: string; frame: number }
/** 회원들의 프로필 사진과 테두리. 사진이 없으면 url은 ''. */
export async function loadFaces(db: SupabaseClient, ids: string[], who = ''): Promise<Record<string, Face>> {
  const want = [...new Set(ids)].slice(0, 100)
  if (!want.length) return {}
  const { data } = await db.rpc('faces', { ids: want }), all = Object.entries((data ?? {}) as Record<string, { avatar: string | null; frame: number }>)
  const urls = await signPhotos(db, all.flatMap(([, f]) => f.avatar ?? []), who)
  return Object.fromEntries(all.map(([id, f]) => [id, { url: f.avatar ? urls[f.avatar] ?? '' : '', frame: f.frame }]))
}
