'use client'
import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

/** 마이에서 선택 동의를 켜고 끈다. */
export function Consent({ first }: { first: { location: boolean; marketing: boolean } }) {
  const db = useMemo(() => createClient(), []), router = useRouter(), [now, setNow] = useState(first), [err, setErr] = useState('')
  const flip = async (k: 'location' | 'marketing') => { const was = now, on = !now[k]; setNow({ ...now, [k]: on }); setErr(''); const { error } = await db.rpc('set_consent', { kind: k, on_: on }); if (error) { setNow(was); setErr('바꾸지 못했어요. 다시 눌러주세요.') } else router.refresh() }
  return <>{([['location', '위치정보 이용', '내 위치 보기와 방문 인증에 써요'], ['marketing', '새 기능과 이벤트 소식', '선택이에요']] as const).map(([k, n, d]) => <label key={k} className="check"><input type="checkbox" checked={now[k]} onChange={() => flip(k)} /><span>{n}<br /><span className="s">{d}</span></span></label>)}{err && <p className="err" role="alert">{err}</p>}</>
}
