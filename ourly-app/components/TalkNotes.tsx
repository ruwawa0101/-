'use client'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { ago } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { loadFaces, type Face } from '@/lib/look'
import { createClient } from '@/lib/supabase/client'
import type { TalkNote } from '@/lib/talk'
import { Avatar } from './Avatar'
import { Flag } from './Flag'

/** 익명일 때 캐릭터 대신 보이는 그림. 사람마다 다르게 하지 않는다. */
export const Anon = () => <span className="anon" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20.500c.6-4 3.500-6 7.500-6s6.900 2 7.500 6" /></svg></span>
export function TalkNotes({ talk, anon: first, onCount }: { talk: string; anon: boolean; onCount: (n: number) => void }) {
  const db = useMemo(() => createClient(), []), [list, setList] = useState<TalkNote[] | null>(null), [faces, setFaces] = useState<Record<string, Face>>({}), [body, setBody] = useState(''), [anon, setAnon] = useState(first), [to, setTo] = useState<TalkNote | null>(null), [say, setSay] = useState(''), box = useRef<HTMLInputElement>(null), [busy, start] = useTransition()
  const load = useCallback(async () => { const { data, error } = await db.rpc('talk_notes', { talk }); if (error) { setSay(errorText(error)); return } const l = data as TalkNote[]; setList(l); onCount(l.length); setFaces(await loadFaces(db, l.flatMap(c => c.author ?? []))) }, [db, talk]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  const run = (f: () => PromiseLike<{ error: { message: string } | null }>, then = () => {}) => start(async () => { const { error } = await f(); if (error) setSay(errorText(error)); else { setSay(''); then(); await load() } })
  const top = (list ?? []).filter(c => !c.reply_to || !list!.some(x => x.id === c.reply_to))
  const item = (c: TalkNote, inner?: React.ReactNode) => <li key={c.id}>{c.author ? <Link href={`/member?id=${c.author}`} aria-label={`${c.name}님의 프로필`}><Avatar value={c.character_key!} face={faces[c.author]} /></Link> : <Anon />}
    <div><p><b>{c.name}</b> {c.writer && c.name !== '글쓴이' && <span className="tag">글쓴이</span>} {c.mine && <span className="tag">나</span>} <span className="s">{ago(c.created_at)}</span>{c.hidden && <span className="tag">신고로 가려짐</span>}</p><p className="body">{c.body}</p>
      <div className="row"><button type="button" className="link" onClick={() => { setTo(c); box.current?.focus() }}>답글</button>{c.mine ? <button type="button" className="link" disabled={busy} onClick={() => run(() => db.rpc('delete_talk_note', { note: c.id }))}>지우기</button> : <Flag kind="talk_note" item={c.id} anon={c.anon} onDone={t => { load(); setSay(t) }} />}</div>{inner}</div></li>
  return (
    <div className="stack talk">
      {list?.length ? <ul className="revs">{top.map(c => item(c, list.some(x => x.reply_to === c.id) && <ul className="revs re">{list.filter(x => x.reply_to === c.id).map(x => item(x))}</ul>))}</ul> : list && <p className="s">첫 댓글을 남겨보세요.</p>}
      {say && <p role="status">{say}</p>}
      {to && <p className="row"><span className="s">{to.name}님에게 답글 쓰는 중</span><button type="button" className="link" onClick={() => setTo(null)}>취소</button></p>}
      <form className="stack" style={{ gap: 6 }} onSubmit={e => { e.preventDefault(); if (body.trim()) run(() => db.rpc('add_talk_note', { talk, body, anon, reply_to: to?.id ?? null }), () => { setBody(''); setTo(null) }) }}>
        <div className="row" style={{ flexWrap: 'nowrap' }}><input ref={box} value={body} onChange={e => setBody(e.target.value)} maxLength={300} placeholder={to ? '답글 쓰기' : '댓글 쓰기'} aria-label="댓글" /><button className="go" style={{ flex: 'none' }} disabled={busy || !body.trim()}>남기기</button></div>
        <label className="check"><input type="checkbox" checked={anon} onChange={e => setAnon(e.target.checked)} />익명으로 남기기</label></form>
    </div>
  )
}
