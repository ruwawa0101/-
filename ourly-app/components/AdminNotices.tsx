'use client'
import { useState } from 'react'
import { ago } from '@/lib/dates'
import { ASK_STATE, type Ask } from './Asks'
import { useAdmin } from './useAdmin'

type Notice = { id: string; title: string; body: string; pinned: boolean; created_at: string }
type Draft = { id: string | null; title: string; body: string; pinned: boolean }
/** 운영자: 공지를 쓰고, 회원 요청에 답한다. */
export function AdminNotices() {
  const n = useAdmin<Notice[]>('notice_list'), a = useAdmin<Ask[]>('feedback_list', '{"every":true}'), [d, setD] = useState<Draft | null>(null), [sure, setSure] = useState(''), [sel, setSel] = useState<Ask | null>(null)
  return (
    <>
      {[n.say, a.say].filter(Boolean).map(s => <p key={s} role="status"><b>{s}</b></p>)}{[n.err, a.err].filter(Boolean).map(s => <p key={s} className="err" role="alert">{s}</p>)}
      <section className="card"><div className="row sp"><h2>공지</h2>{!d && <button type="button" onClick={() => setD({ id: null, title: '', body: '', pinned: false })}>+ 공지 쓰기</button>}</div>
        {d ? <form className="stack" onSubmit={e => { e.preventDefault(); n.run('save_notice', { title: d.title, body: d.body, pinned: d.pinned, notice: d.id }, d.id ? '공지를 고쳤어요.' : '공지를 올렸어요. 모든 회원의 알림에 보여요.', () => setD(null)) }}><label>제목<input value={d.title} maxLength={60} required onChange={e => setD({ ...d, title: e.target.value })} /></label><label>내용<textarea rows={5} maxLength={2000} required value={d.body} onChange={e => setD({ ...d, body: e.target.value })} /></label>
          <label className="check"><input type="checkbox" checked={d.pinned} onChange={e => setD({ ...d, pinned: e.target.checked })} /><span>맨 위에 두기</span></label><div className="row"><button className="go" disabled={n.busy}>{d.id ? '저장' : '올리기'}</button><button type="button" onClick={() => setD(null)}>취소</button></div></form>
          : n.data?.length ? <ul className="list">{n.data.map(x => <li key={x.id}><span className="x"><b>{x.title}</b>{x.pinned && <> <span className="tag">중요</span></>}<br /><span className="s">{ago(x.created_at)}</span></span><button type="button" onClick={() => setD(x)}>고치기</button>{sure === x.id ? <button type="button" disabled={n.busy} onClick={() => n.run('delete_notice', { notice: x.id }, '공지를 지웠어요.')}>정말 지우기</button> : <button type="button" onClick={() => setSure(x.id)}>지우기</button>}</li>)}</ul> : <p className="s">아직 공지가 없어요.</p>}</section>
      <section className="card"><h2>회원 요청</h2>{sel ? <form className="stack" onSubmit={e => { e.preventDefault(); a.run('answer_feedback', { item: sel.id, status: sel.status === 'wait' ? 'plan' : sel.status, answer: sel.answer }, '답했어요.', () => setSel(null)) }}><p className="s">{sel.who} · {sel.kind} · {ago(sel.created_at)}</p><p className="note" style={{ whiteSpace: 'pre-wrap' }}>{sel.body}</p>
          <div className="row" role="group" aria-label="상태">{(['plan', 'done', 'no'] as const).map(k => <button key={k} type="button" aria-pressed={sel.status === k || (sel.status === 'wait' && k === 'plan')} onClick={() => setSel({ ...sel, status: k })}>{ASK_STATE[k]}</button>)}</div><label>답변 (선택)<textarea rows={3} maxLength={500} value={sel.answer} onChange={e => setSel({ ...sel, answer: e.target.value })} /></label><div className="row"><button className="go" disabled={a.busy}>답하기</button><button type="button" onClick={() => setSel(null)}>취소</button></div></form>
          : a.data?.length ? <ul className="list">{a.data.map(x => <li key={x.id}><span className="x"><span className="tag">{ASK_STATE[x.status]}</span> <span className="s">{x.who} · {x.kind} · {ago(x.created_at)}</span><br />{x.body.length > 80 ? `${x.body.slice(0, 80)}…` : x.body}</span><button type="button" onClick={() => setSel(x)}>{x.status === 'wait' ? '답하기' : '보기'}</button></li>)}</ul> : <p className="s">받은 요청이 없어요.</p>}</section>
    </>
  )
}
