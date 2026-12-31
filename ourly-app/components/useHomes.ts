'use client'
import { useEffect, useState } from 'react'
import { getHome } from '@/lib/home'
import type { Home } from '@/lib/plan'
import { createClient } from '@/lib/supabase/client'

/** 나와 상대방의 집. 내 집은 이 휴대폰에 정해둔 것을 먼저 쓴다. */
export function useHomes(): Home[] {
  const [v, set] = useState<Home[]>([])
  useEffect(() => {
    let gone = false; const me = getHome()
    createClient().rpc('our_homes').then(({ data }) => { if (!gone) set(data ? (data as Home[]).map(h => h.mine && me ? { ...h, at: me } : h) : [{ id: 'me', name: '', mine: true, at: me }]) })
    return () => { gone = true }
  }, [])
  return v
}
