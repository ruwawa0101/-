'use client'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

export function FollowButton({ who, first }: { who: string; first: boolean }) {
  const db = useMemo(() => createClient(), []), router = useRouter(), [on, setOn] = useState(first), [busy, start] = useTransition()
  return <button type="button" className={on ? '' : 'go'} aria-pressed={on} disabled={busy} onClick={() => start(async () => { const { error } = await db.rpc('follow', { who, on_: !on }); if (!error) { setOn(!on); router.refresh() } })}>{on ? '팔로잉' : '팔로우'}</button>
}
