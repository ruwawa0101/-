'use client'
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { ago } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import { Flag } from './Flag'

type Inquiry = { id: string; sender: string; nickname: string; can_meet: boolean; kind: string; body: string; reply: string; replied_at: string | null; created_at: string }
const KINDS = ['협찬·광고', '장소·코스', '기타']
/** 우리 것이면 받은 문의함, 남의 것이면 문의 보내기 */
export function Inquiries({ who, name, ours, open }: { who: string; name: string; ours: boolean; open: boolean }) {
  const db = useMemo(() => createClient(), []), [list, setList] = useState<Inquiry[] | null>(null), [on, setOn] = useState(open), [kind, setKind] = useState(KINDS[0]), [body, setBody] = useState(''), [reply, setReply] = useState<{ id: string; text: string } | null>(null)
  const [say, setSay] = useState(''), [err, setErr] = useState(''), [asking, ask] = useState(''), [busy, start] = useTransition()
  const load = useCallback(async () => { const { data, error } = await db.rpc('inquiries_of', { who }); if (error) setErr(errorText(error)); setList((data ?? []) as Inquiry[]) }, [db, who])
  useEffect(() => { load() }, [load])
  const run = (name: string, args: object, text: string, after?: () => void) => start(async () => { const { error } = await db.rpc(name, args); if (error) { setErr(errorText(error)); return } setErr(''); setSay(text); after?.(); await load() })
  return (
    <>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {ours ? <section className="card"><label className="check"><input type="checkbox" checked={on} disabled={busy} onChange={() => { const v = !on; run('set_ask', { on_: v }, v ? '이제 문의를 받아요.' : '문의를 받지 않아요. 받은 문의는 그대로 볼 수 있어요.', () => setOn(v)) }} /><span>문의 받기<br /><span className="s">켜면 다른 회원이 우리 프로필에서 문의를 보낼 수 있어요. 둘 다 보고 답장할 수 있어요.</span></span></label></section>
        : on ? <form className="card" onSubmit={e => { e.preventDefault(); run('send_inquiry', { who, kind, body }, '문의를 보냈어요. 답장이 오면 알림에 나와요.', () => setBody('')) }}><h2>{name}에게 문의하기</h2>
          <label>종류<select value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(k => <option key={k}>{k}</option>)}</select></label>
          <label>내용<textarea rows={5} required maxLength={500} value={body} onChange={e => setBody(e.target.value)} placeholder="무엇이 궁금한가요?" /></label>
          <p className="s">받는 두 사람만 볼 수 있고 내 이름이 함께 보여요. 주민번호나 계좌번호 같은 정보는 적지 마세요.</p><button className="go" disabled={busy || !body.trim()}>{busy ? '잠시만요…' : '보내기'}</button></form>
          : <p className="s" style={{ textAlign: 'center' }}>지금은 문의를 받지 않아요.</p>}
      {list && list.length > 0 && <section className="card"><h2>{ours ? '받은 문의' : '내가 보낸 문의'}</h2><ul className="asks">{list.map(i => <li key={i.id}>
        <p>{ours && (i.can_meet ? <Link href={`/member?id=${i.sender}`}><b>{i.nickname}</b></Link> : <b>{i.nickname}</b>)} <span className="tag">{i.kind}</span> <span className="s">{ago(i.created_at)}</span></p><p className="body" style={{ whiteSpace: 'pre-wrap' }}>{i.body}</p>
        {i.reply && reply?.id !== i.id && <div className="note"><b>{ours ? '우리 답장' : `${name}의 답장`}</b><p style={{ whiteSpace: 'pre-wrap' }}>{i.reply}</p></div>}
        {ours && reply?.id === i.id ? <form className="stack" onSubmit={e => { e.preventDefault(); run('reply_inquiry', { inquiry: i.id, reply: reply.text }, '답장을 보냈어요.', () => setReply(null)) }}><label>답장<textarea rows={3} required maxLength={500} autoFocus value={reply.text} onChange={e => setReply({ id: i.id, text: e.target.value })} /></label><div className="row"><button className="go" disabled={busy}>답장 보내기</button><button type="button" onClick={() => setReply(null)}>취소</button></div></form>
          : asking === i.id ? <div className="row"><button type="button" className="go" disabled={busy} onClick={() => run('delete_inquiry', { inquiry: i.id }, '문의를 지웠어요.', () => ask(''))}>정말 지우기</button><button type="button" onClick={() => ask('')}>취소</button></div>
            : <div className="row">{ours && <button type="button" onClick={() => setReply({ id: i.id, text: i.reply })}>{i.reply ? '답장 고치기' : '답장하기'}</button>}<button type="button" onClick={() => ask(i.id)}>지우기</button>{ours && <Flag kind="inquiry" item={i.id} onDone={t => { setSay(t); load() }} />}</div>}</li>)}</ul></section>}
      {list && !list.length && ours && <p className="s" style={{ textAlign: 'center' }}>아직 받은 문의가 없어요.</p>}
    </>
  )
}
