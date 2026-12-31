'use client'
import { useTransition } from 'react'
import { signOut } from '@/app/actions'
import { forget } from '@/lib/feed'
import { dropTix } from '@/lib/offline'
import { turnOff } from '@/lib/push'
import { createClient } from '@/lib/supabase/client'

/** 로그아웃하면 이 휴대폰으로 오던 내 알림도 끈다. */
export function SignOut() {
  const [busy, start] = useTransition()
  return <button type="button" disabled={busy} onClick={() => start(async () => { try { await turnOff(createClient()) } catch { /* 알림을 켠 적이 없으면 그냥 나간다 */ } forget(); await dropTix(); await signOut() })}>{busy ? '잠시만요…' : '로그아웃'}</button>
}
