'use client'
import { useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export function RankName({ uid, first }: { uid: string; first: 'name' | 'anon' }) {
  const db = useMemo(() => createClient(), []), [now, setNow] = useState(first), [err, setErr] = useState('')
  const pick = async (v: 'name' | 'anon') => { const was = now; setNow(v); setErr(''); const { error } = await db.from('profiles').update({ rank_show: v }).eq('id', uid); if (error) { setNow(was); setErr('바꾸지 못했어요. 다시 눌러주세요.') } }
  return <><fieldset className="who2"><legend>순위에 보이는 나</legend>{([['name', '이름과 캐릭터'], ['anon', '익명 회원']] as const).map(([k, n]) => <label key={k}><input type="radio" name="rank" checked={now === k} onChange={() => pick(k)} />{n}</label>)}</fieldset><p className="s">둘 중 한 명이라도 익명을 고르면 우리 팀은 익명으로 보여요. 점수와 순위는 그대로예요. 이름을 보이면 순위에서 눌러 우리 프로필을 볼 수 있어요.</p>{err && <p className="err" role="alert">{err}</p>}</>
}
