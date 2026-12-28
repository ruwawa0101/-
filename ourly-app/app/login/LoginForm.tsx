'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export function LoginForm({ next }: { next: string }) {
  const [msg, setMsg] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const back = () => `${location.origin}/auth/callback?next=${encodeURIComponent(next)}`
  const kakao = async () => {
    setBusy(true); setErr('')
    const { error } = await createClient().auth.signInWithOAuth({ provider: 'kakao', options: { redirectTo: back() } })
    if (error) { setErr('카카오 로그인을 열지 못했어요. 다시 해주세요.'); setBusy(false) }
  }
  const mail = async (f: FormData) => {
    setBusy(true); setErr(''); setMsg('')
    const { error } = await createClient().auth.signInWithOtp({ email: String(f.get('email')).trim(), options: { emailRedirectTo: back() } })
    if (error) setErr('메일을 보내지 못했어요. 주소를 확인하고 조금 뒤에 다시 해주세요.')
    else setMsg('로그인 링크를 메일로 보냈어요. 지금 쓰는 이 브라우저에서 열어주세요.')
    setBusy(false)
  }
  return (
    <div className="stack">
      <button className="kakao" onClick={kakao} disabled={busy}>카카오로 시작하기</button>
      <form action={mail}><label>이메일<input name="email" type="email" required autoComplete="email" /></label><button disabled={busy}>이메일로 로그인 링크 받기</button></form>
      {err && <p className="err" role="alert">{err}</p>}{msg && <p role="status">{msg}</p>}
    </div>
  )
}
