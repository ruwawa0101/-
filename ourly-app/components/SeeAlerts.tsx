'use client'
import { useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

/** 알림 화면을 열면 읽은 것으로 표시한다. */
export function SeeAlerts() {
  useEffect(() => { createClient().rpc('see_alerts').then(() => {}) }, [])
  return null
}
