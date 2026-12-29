'use client'
import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

/** 팔로우 전에는 꽉 찬 빨간 버튼, 팔로우 중에는 흰 바탕에 체크. back: 상대가 먼저 나를 팔로우했다. */
export function FollowButton({ who, first, back = false }: { who: string; first: boolean; back?: boolean }) {
  const db = useMemo(() => createClient(), []), router = useRouter(), [on, setOn] = useState(first), [err, setErr] = useState(''), [busy, start] = useTransition()
  return <><button type="button" className={on ? 'fol' : 'go'} aria-label={on ? '팔로우 중, 누르면 취소' : back ? '맞팔로우하기' : '팔로우하기'} disabled={busy} onClick={() => start(async () => { const { error } = await db.rpc('follow', { who, on_: !on }); if (error) { setErr(errorText(error)); return } setErr(''); setOn(!on); router.refresh() })}>{on ? '✓ 팔로잉' : back ? '맞팔로우' : '+ 팔로우'}</button>{err && <span className="err" role="alert">{err}</span>}</>
}
