'use client'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { ago } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { loadFaces, type Face } from '@/lib/look'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from './Avatar'
import { Flag } from './Flag'

type Comment = { id: string; author: string; nickname: string; character_key: string; body: string; reply_to: string | null; created_at: string; mine: boolean; ours: boolean; can_delete: boolean; hidden: boolean }
export function Comments({ post, onCount }: { post: string; onCount: (n: number) => void }) {
  const db = useMemo(() => createClient(), []), [list, setList] = useState<Comment[] | null>(null), [body, setBody] = useState(''), [say, setSay] = useState(''), [faces, setFaces] = useState<Record<string, Face>>({}), [to, setTo] = useState<Comment | null>(null), box = useRef<HTMLInputElement>(null), [busy, start] = useTransition()
  const load = useCallback(async () => { const { data, error } = await db.rpc('post_comments', { post }); if (error) setSay(errorText(error)); else { setList(data as Comment[]); onCount((data as Comment[]).length); setFaces(await loadFaces(db, (data as Comment[]).map(c => c.author))) } }, [db, post]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load() }, [load])
  const run = (f: () => PromiseLike<{ error: { message: string } | null }>, then = () => {}) => start(async () => { const { error } = await f(); if (error) setSay(errorText(error)); else { setSay(''); then(); await load() } })
  const top = (list ?? []).filter(c => !c.reply_to || !list!.some(x => x.id === c.reply_to))
  const text = (c: Comment) => <><p><b>{c.nickname}</b> <span className="s">{ago(c.created_at)}</span>{c.hidden && <span className="tag">신고로 가려짐</span>}</p><p className="body">{c.body}</p>
    <div className="row"><button type="button" className="link" onClick={() => { setTo(c); box.current?.focus() }}>답글</button>{c.can_delete && <button type="button" className="link" disabled={busy} onClick={() => run(() => db.rpc('delete_comment', { comment: c.id }))}>지우기</button>}{!c.ours && <Flag kind="comment" item={c.id} onDone={t => { load(); setSay(t) }} />}</div></>
  return (
    <div className="stack talk">
      {list?.length ? <ul className="revs">{top.map(c => <li key={c.id}><Link href={`/member?id=${c.author}`} aria-label={`${c.nickname}님의 프로필`}><Avatar value={c.character_key} face={faces[c.author]} /></Link><div>{text(c)}
        {list.some(x => x.reply_to === c.id) && <ul className="revs re">{list.filter(x => x.reply_to === c.id).map(x => <li key={x.id}><Link href={`/member?id=${x.author}`} aria-label={`${x.nickname}님의 프로필`}><Avatar value={x.character_key} face={faces[x.author]} /></Link><div>{text(x)}</div></li>)}</ul>}</div></li>)}</ul> : list && <p className="s">첫 댓글을 남겨보세요.</p>}
      {say && <p role="status">{say}</p>}
      {to && <p className="row"><span className="s">{to.nickname}님에게 답글 쓰는 중</span><button type="button" className="link" onClick={() => setTo(null)}>취소</button></p>}
      <form className="row" style={{ display: 'flex', flexWrap: 'nowrap' }} onSubmit={e => { e.preventDefault(); if (body.trim()) run(() => db.rpc('add_comment', { post, body, ...(to ? { reply_to: to.id } : {}) }), () => { setBody(''); setTo(null) }) }}><input ref={box} value={body} onChange={e => setBody(e.target.value)} maxLength={300} placeholder={to ? '답글 쓰기' : '댓글 쓰기'} aria-label="댓글" /><button className="go" style={{ flex: 'none' }} disabled={busy || !body.trim()}>남기기</button></form>
    </div>
  )
}
