'use client'
import { useState, useTransition } from 'react'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

/** 내 코드와 우리 코드. 누르기 전에는 가려둔다. */
export function MyCodes({ linked }: { linked: boolean }) {
  const [codes, setCodes] = useState<{ me: string; us: string | null } | null>(null), [say, setSay] = useState(''), [busy, start] = useTransition()
  const show = () => start(async () => { const { data, error } = await createClient().rpc('my_codes'); if (error) setSay(errorText(error)); else { setCodes(data as { me: string; us: string | null }); setSay('') } })
  const copy = async (c: string) => { try { await navigator.clipboard.writeText(c); setSay('코드를 복사했어요.') } catch { setSay('코드를 길게 눌러 복사해주세요.') } }
  const row = (name: string, note: string, code?: string | null) => <li key={name}><span className="x"><b>{name}</b><br /><span className="s">{note}</span><br /><span className="code">{code ?? '••-••••••••'}</span></span>{code && <button type="button" onClick={() => copy(code)}>복사</button>}</li>
  return (
    <section className="card"><h2>{linked ? '우리 코드' : '내 코드'}</h2><ul className="list">{linked && row('우리 코드', '우리 둘에게만 보여요', codes?.us)}{row('내 코드', '나에게만 보여요. 상대방에게도 안 보여요', codes?.me)}</ul>
      {say && <p role="status">{say}</p>}{codes ? <button type="button" onClick={() => { setCodes(null); setSay('') }}>코드 가리기</button> : <button type="button" disabled={busy} onClick={show}>{busy ? '잠시만요…' : '코드 보기'}</button>}
      <p className="s">운영자에게 문의할 때 회원을 정확히 찾는 번호예요. 이 코드로 로그인하거나 연결할 수는 없어요.</p></section>
  )
}
