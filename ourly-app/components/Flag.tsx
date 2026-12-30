'use client'
import { useMemo, useState, useTransition } from 'react'
import { errorText } from '@/lib/errors'
import { REASONS } from '@/lib/feed'
import { createClient } from '@/lib/supabase/client'

/** 다른 회원의 글을 신고하거나 그 회원을 차단한다. */
export function Flag({ kind, item, anon = false, onDone }: { kind: 'post' | 'review' | 'comment' | 'profile' | 'inquiry' | 'course' | 'course_review' | 'talk' | 'talk_note'; item: string; anon?: boolean; onDone: (text: string) => void }) {
  const db = useMemo(() => createClient(), []), [open, setOpen] = useState(false), [reason, setReason] = useState('spam'), [err, setErr] = useState(''), [busy, start] = useTransition()
  const send = (name: string, args: object, text: string) => start(async () => { const { error } = await db.rpc(name, { kind, item, ...args }); if (error) setErr(errorText(error)); else onDone(text) })
  if (!open) return <button type="button" className="link" onClick={() => setOpen(true)}>신고·차단</button>
  return (
    <div className="stack note" style={{ width: '100%' }}><label>무엇이 문제인가요?<select value={reason} onChange={e => setReason(e.target.value)}>{Object.entries(REASONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {err && <p role="alert">{err}</p>}
      <div className="row"><button type="button" className="go" disabled={busy} onClick={() => send('report_content', { reason }, kind === 'profile' ? '신고했어요. 운영팀이 확인할게요.' : kind === 'inquiry' ? '신고했어요. 이 문의는 나에게 더 보이지 않아요.' : kind === 'course' ? '신고했어요. 이 코스는 더 보이지 않아요.' : '신고했어요. 이 글은 더 보이지 않아요.')}>신고하기</button>
        <button type="button" disabled={busy} onClick={() => send('block_author', {}, anon ? '가렸어요. 이 회원이 익명으로 쓴 글과 댓글이 보이지 않아요. 마이에서 풀 수 있어요.' : '차단했어요. 서로의 공개 글이 보이지 않아요. 마이에서 풀 수 있어요.')}>{anon ? '이 익명 회원 가리기' : '이 회원 차단'}</button><button type="button" onClick={() => setOpen(false)}>취소</button></div></div>
  )
}
