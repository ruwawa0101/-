import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { safeNext } from '@/lib/safe-next'
import { createClient } from '@/lib/supabase/server'
import { LoginForm } from './LoginForm'

export const metadata: Metadata = { title: '로그인' }
export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string; bye?: string; review?: string }> }) {
  const q = await searchParams, next = safeNext(typeof q.next === 'string' ? q.next : '/')
  const db = await createClient()
  const { data } = await db.auth.getClaims()
  if (data?.claims?.sub) redirect(next)
  return (
    <main style={{ textAlign: 'center' }}>
      <div><img src="/logo.webp" alt="Ourly" width={240} height={123} /><img src="/characters/couple.webp" alt="" width={300} style={{ display: 'block', height: 'auto', margin: '12px auto 0' }} /></div>
      <p>{next.startsWith('/invite/') ? '초대를 받으셨네요! 로그인하면 바로 연결할 수 있어요.' : '둘만의 기록을 함께 쌓아요.'}</p>
      {q.error && <p className="err" role="alert">로그인을 마치지 못했어요. 다시 해주세요.</p>}
      {q.bye && <p role="status">탈퇴했어요. 그동안 고마웠어요.</p>}
      <LoginForm next={next} review={q.review === '1'} />
      <p className="s"><a href="/legal/terms">이용약관</a> · <a href="/legal/privacy">개인정보 처리방침</a> · <a href="/delete-account">탈퇴 안내</a> · <a href="/login?review=1" lang="en">App review</a></p>
    </main>
  )
}
