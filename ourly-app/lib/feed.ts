import type { SupabaseClient } from '@supabase/supabase-js'
import type { Team } from './look'
import type { Category } from './place'

export type Post = {
  id: string; author: string; mine: boolean; ours: boolean; nickname: string; character_key: string; body: string; photos: string[]; videos: string[]; address: string; team: (Omit<Team, 'shown'>) | null; day: string; is_public: boolean; waiting: boolean; hidden: boolean
  created_at: string; place: { id: string; name: string; category: Category; address: string } | null; likes: number; liked: boolean; comments: number; kept: boolean; tier: number; fans: boolean; tags: string[]; picked: boolean; can_pick: boolean
}
export type Review = { id: string; mine: boolean; ours: boolean; nickname: string; character_key: string; stars: number; body: string; visited_on: string; nth: number; waiting: boolean; down: boolean; hidden: boolean }
export type Reviews = { average: number | null; teams: number; ours: number; list: Review[] }
export const PAGE = 20, MAX_PHOTOS = 5, MAX_REVIEWS = 3
export const REASONS = { spam: '광고, 도배', abuse: '욕설, 비방', sexual: '선정적인 내용', privacy: '얼굴, 연락처 같은 개인정보', fake: '거짓 정보', other: '그 밖의 문제' } as const

/** 한 시간 동안 쓸 수 있는 사진 주소를 받는다. 볼 수 없는 사진은 빠진다. */
export async function signPhotos(db: SupabaseClient, paths: string[]): Promise<Record<string, string>> {
  const want = [...new Set(paths)]
  if (!want.length) return {}
  const { data } = await db.storage.from('photos').createSignedUrls(want, 3600)
  return Object.fromEntries((data ?? []).flatMap(x => x.path && x.signedUrl ? [[x.path, x.signedUrl]] : []))
}

/** 긴 쪽을 max(보통 1440px)로 줄여 다시 그린다. 사진에 숨어 있는 촬영 위치 정보도 이때 사라진다. */
export async function shrink(file: Blob, max = 1440): Promise<Blob> {
  const img = await createImageBitmap(file, { imageOrientation: 'from-image' }), k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas')
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); img.close()
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('photo')), 'image/jpeg', .82))
}
