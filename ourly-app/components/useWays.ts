'use client'
import { useCallback, useEffect, useState } from 'react'
import type { Way, Ways } from '@/lib/travel'

const KEY = 'ourly-ways'
const read = (): Ways => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' ? v : {} } catch { return {} } }
/** 구간마다 고른 가는 방법. 이 휴대폰에만 저장하고, 최근 200개까지 둔다. */
export function useWays(): [Ways, (leg: string, way: Way) => void] {
  const [v, set] = useState<Ways>({})
  useEffect(() => { const f = () => set(read()); f(); addEventListener(KEY, f); return () => removeEventListener(KEY, f) }, [])
  return [v, useCallback((leg, way) => {
    const { [leg]: _, ...rest } = read(), next = Object.fromEntries([...Object.entries(rest), [leg, way]].slice(-200)) as Ways
    try { localStorage.setItem(KEY, JSON.stringify(next)); dispatchEvent(new Event(KEY)) } catch { set(next) }
  }, [])]
}
