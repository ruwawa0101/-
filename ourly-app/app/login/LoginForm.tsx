'use client'
import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'

/** review: 스토어 심사하는 사람은 메일을 받을 수 없어서, /login?review=1에서만 비밀번호 칸을 보여준다. 계정은 운영자가 Supabase에서 만든다. */
export function LoginForm({ next, review = false }: { next: string; review?: boolean }) {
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
  const pass = async (f: FormData) => {
    setBusy(true); setErr('')
    const { error } = await createClient().auth.signInWithPassword({ email: String(f.get('email')).trim(), password: String(f.get('password')) })
    if (error) { setErr('Email or password is incorrect. / 이메일이나 비밀번호가 맞지 않아요.'); setBusy(false) } else location.replace(next)
  }
  if (review) return <form className="stack" action={pass}><p><b>App review sign-in</b><br /><span className="s">심사용 로그인</span></p><label>Email<input name="email" type="email" required autoComplete="username" /></label><label>Password<input name="password" type="password" required autoComplete="current-password" /></label><button className="go" disabled={busy}>Sign in</button>{err && <p className="err" role="alert">{err}</p>}</form>
  return (
    <div className="stack">
      <button className="kakao" onClick={kakao} disabled={busy}>카카오로 시작하기</button>
      <form action={mail}><label>이메일<input name="email" type="email" required autoComplete="email" /></label><button disabled={busy}>이메일로 로그인 링크 받기</button></form>
      {err && <p className="err" role="alert">{err}</p>}{msg && <p role="status">{msg}</p>}
    </div>
  )
}
