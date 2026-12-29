import { cache } from 'react'
import { ready, SUPABASE_KEY, SUPABASE_URL } from './env'
import { DEFAULTS, type Kind } from './kinds'

/** 카테고리 목록. 5분 동안 기억해두고, 운영자가 바꾸면 바로 새로 읽는다. */
export const loadKinds = cache(async (): Promise<Kind[]> => {
  if (!ready) return DEFAULTS
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/place_kinds?select=key,label,color,icon,timed,shown,sort&order=sort`, { headers: { apikey: SUPABASE_KEY }, next: { revalidate: 300, tags: ['kinds'] }, signal: AbortSignal.timeout(4000) })
    const list = r.ok ? await r.json() as Kind[] : []
    return list.length ? list : DEFAULTS
  } catch { return DEFAULTS }
})
