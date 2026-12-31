'use client'
import { useEffect } from 'react'
import { keepTix } from '@/lib/offline'
import type { Plan } from '@/lib/plan'
import { createClient } from '@/lib/supabase/client'

/** 가까운 일정과 표를 이 휴대폰에 담아둔다. 지하나 기차에서 인터넷이 끊겨도 볼 수 있다. */
export function KeepTix({ plans, today }: { plans: Plan[]; today: string }) {
  useEffect(() => {
    const t = setTimeout(async () => { try { if ('serviceWorker' in navigator) await navigator.serviceWorker.register('/sw.js'); await keepTix(createClient(), plans, today) } catch { /* 담지 못해도 앱은 쓸 수 있다 */ } }, 1500)
    return () => clearTimeout(t)
  }, [plans, today])
  return null
}
