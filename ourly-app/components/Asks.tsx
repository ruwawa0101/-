'use client'
import { useMemo, useState, useTransition } from 'react'
import { ago } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

export type Ask = { id: string; who: string | null; kind: string; body: string; status: 'wait' | 'plan' | 'done' | 'no'; answer: string; created_at: string }
export const ASK_STATE = { wait: '확인 전', plan: '준비 중', done: '반영했어요', no: '어려워요' } as const
/** 회원이 오류나 바라는 기능을 보낸다. */
export function Asks({ first }: { first: Ask[] }) {
  const db = useMemo(() => createClient(), []), [list, setList] = useState(first), [kind, setKind] = useState('오류'), [body, setBody] = useState(''), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  const run = (name: string, args: object, text: string, then?: () => void) => start(async () => { const { error } = await db.rpc(name, args); if (error) { setErr(errorText(error)); return } const { data } = await db.rpc('feedback_list'); setList((data ?? []) as Ask[]); setErr(''); setSay(text); then?.() })
  return (
    <>
      <form className="card" onSubmit={e => { e.preventDefault(); run('send_feedback', { kind, body }, '보냈어요. 답이 오면 알림으로 알려드릴게요.', () => setBody('')) }}><h2>무엇을 도와드릴까요?</h2>
        <div className="row" role="group" aria-label="종류">{[['오류', '안 되는 게 있어요'], ['기능', '이런 기능이 필요해요'], ['기타', '그 밖에']].map(([k, n]) => <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>{n}</button>)}</div>
        <label>내용<textarea rows={5} maxLength={1000} value={body} onChange={e => { setBody(e.target.value); setErr('') }} placeholder={kind === '오류' ? '어느 화면에서 무엇을 눌렀을 때 그런지 적어주세요.' : '어떤 점이 좋아지면 좋을지 적어주세요.'} /></label><p className="s">비밀번호나 연락처는 적지 마세요. 운영자만 볼 수 있어요.</p>
        <button className="go" disabled={busy}>{busy ? '잠시만요…' : '보내기'}</button></form>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {list.length > 0 && <section className="card"><h2>내가 보낸 요청</h2><ul className="list">{list.map(a => <li key={a.id}><span className="x"><span className="tag">{ASK_STATE[a.status]}</span> <span className="s">{a.kind} · {ago(a.created_at)}</span><br /><span style={{ whiteSpace: 'pre-wrap' }}>{a.body}</span>{a.answer && <span className="note" style={{ display: 'block', marginTop: 8, whiteSpace: 'pre-wrap' }}><b>답변</b><br />{a.answer}</span>}</span><button type="button" disabled={busy} aria-label="요청 지우기" onClick={() => run('delete_feedback', { item: a.id }, '지웠어요.')}>지우기</button></li>)}</ul></section>}
    </>
  )
}
