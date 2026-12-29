import type { SupabaseClient } from '@supabase/supabase-js'
import type { Team } from './look'
import type { Category } from './place'

export type Post = {
  id: string; author: string; mine: boolean; ours: boolean; nickname: string; character_key: string; body: string; photos: string[]; videos: string[]; address: string; team: (Omit<Team, 'shown'>) | null; day: string; is_public: boolean; waiting: boolean; hidden: boolean; open_on?: string | null
  created_at: string; place: { id: string; name: string; category: Category; address: string } | null; likes: number; liked: boolean; comments: number; kept: boolean; tier: number; fans: boolean; ad: boolean; tags: string[]; picked: boolean; can_pick: boolean
}
export type Review = { id: string; mine: boolean; ours: boolean; nickname: string; character_key: string; stars: number; body: string; visited_on: string; nth: number; waiting: boolean; down: boolean; hidden: boolean }
export type Reviews = { average: number | null; teams: number; ours: number; list: Review[] }
export const PAGE = 20, MAX_PHOTOS = 5, MAX_REVIEWS = 3
export const REASONS = { spam: '광고, 도배', abuse: '욕설, 비방', sexual: '선정적인 내용', privacy: '얼굴, 연락처 같은 개인정보', fake: '거짓 정보', ad: '광고 표시가 없어요', other: '그 밖의 문제' } as const

/** 목록에 쓰는 작은 사진(480px). 올릴 때 큰 사진과 함께 만든다. 예전 사진에는 없어서 큰 사진을 대신 보여준다. */
export const thumb = (path: string) => path.replace(/\.jpg$/, '_t.jpg')
export const small = (urls: Record<string, string>, path: string) => urls[thumb(path)] || urls[path]
export const withThumbs = (paths: string[]) => paths.flatMap(p => [p, thumb(p)])

// 받은 주소를 50분 동안 기억한다. 주소가 그대로여야 휴대폰이 사진을 다시 받지 않는다.
const memo = new Map<string, { u: string; t: number }>(), KEY = 'ourly-urls', LIFE = 50 * 60e3, browser = typeof window !== 'undefined'
let read = false
const recall = () => { if (!browser || read) return; read = true; try { for (const [k, v] of JSON.parse(sessionStorage.getItem(KEY) ?? '[]')) memo.set(k, v) } catch { /* 기억하지 못해도 쓸 수 있다 */ } }
const keep = () => { const now = Date.now(); for (const [k, v] of memo) if (now - v.t > LIFE) memo.delete(k); while (memo.size > 2000) memo.delete(memo.keys().next().value!); if (browser) try { sessionStorage.setItem(KEY, JSON.stringify([...memo].slice(-400))) } catch { /* 위와 같다 */ } }
/** 로그아웃할 때 지운다. */
export const forget = () => { memo.clear(); try { sessionStorage.removeItem(KEY) } catch { /* 위와 같다 */ } }
/** 한 시간 동안 쓸 수 있는 사진 주소를 받는다. 볼 수 없는 사진은 빠진다. 서버는 여러 사람이 함께 쓰므로 who(회원)를 줄 때만 그 사람 것으로 기억한다. */
export async function signPhotos(db: SupabaseClient, paths: string[], who = ''): Promise<Record<string, string>> {
  recall()
  const now = Date.now(), able = browser || !!who, out: Record<string, string> = {}, want: string[] = []
  for (const p of new Set(paths)) { const m = able ? memo.get(who + p) : undefined; if (m && now - m.t < LIFE) { if (m.u) out[p] = m.u } else want.push(p) }
  if (!want.length) return out
  const { data } = await db.storage.from('photos').createSignedUrls(want, 3600)
  if (!data) return out
  for (const x of data) if (x.path && x.signedUrl) { out[x.path] = x.signedUrl; if (able) memo.set(who + x.path, { u: x.signedUrl, t: now }) }
  // 작은 사진이 없는 예전 사진은 5분 동안 다시 묻지 않는다.
  if (able) { for (const p of want) if (!out[p] && p.endsWith('_t.jpg')) memo.set(who + p, { u: '', t: now - LIFE + 5 * 60e3 }); keep() }
  return out
}

/** 긴 쪽을 max(보통 1440px)로 줄여 다시 그린다. 사진에 숨어 있는 촬영 위치 정보도 이때 사라진다. */
export async function shrink(file: Blob, max = 1440): Promise<Blob> {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); img.close()
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('photo')), 'image/jpeg', .82))
}
