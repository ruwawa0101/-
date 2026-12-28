import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { signOut } from '@/app/actions'
import { Join } from '@/components/Join'
import { TERMS_DATE } from '@/lib/legal'
import { safeNext } from '@/lib/safe-next'
import { requireUser } from '@/lib/supabase/server'

export const metadata: Metadata = { title: '시작하기' }
export default async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const q = await searchParams, next = safeNext(typeof q.next === 'string' ? q.next : '/'), { db } = await requireUser(`/welcome?next=${encodeURIComponent(next)}`)
  const { data, error } = await db.from('agreements').select('way, version').maybeSingle()
  if (error) throw new Error('agreements')
  if (data && data.version >= TERMS_DATE) redirect(next)
  // 약관이 생기기 전에 가입한 회원에게는 시작 방식을 다시 묻지 않는다.
  const { data: old } = await db.from('couple_members').select('user_id').limit(1)
  return <main><Join next={next} invited={next.startsWith('/invite/')} again={data?.way ?? (old?.length ? 'duo' : null)} /><form action={signOut}><button className="link">다른 계정으로 로그인</button></form></main>
}
