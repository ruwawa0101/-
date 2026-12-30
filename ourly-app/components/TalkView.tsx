'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { ago } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { loadFaces, type Face } from '@/lib/look'
import { createClient } from '@/lib/supabase/client'
import { share, TALK_PAGE, TOPICS, until, type Talk, type Topic } from '@/lib/talk'
import { Avatar } from './Avatar'
import { Flag } from './Flag'
import { TalkForm } from './TalkForm'
import { Anon, TalkNotes } from './TalkNotes'

type Which = 'new' | 'hot' | 'mine'
/** 커뮤니티. 물어보는 글을 올리고, 고르고, 댓글을 단다. */
export function TalkView({ first, one, fresh }: { first: Talk[]; one: Talk | null; fresh: boolean }) {
  const db = useMemo(() => createClient(), []), [which, setWhich] = useState<Which>('new'), [topic, setTopic] = useState<Topic | ''>(''), [list, setList] = useState(first), [more, setMore] = useState(first.length >= TALK_PAGE), [sel, setSel] = useState<Talk | null>(one), [writing, setWriting] = useState(fresh), [asking, setAsking] = useState(false), [faces, setFaces] = useState<Record<string, Face>>({}), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  // 알림을 눌러 다른 글로 넘어올 때도 바꿔 보여준다.
  useEffect(() => { setSel(one); setAsking(false) }, [one])
  useEffect(() => { if (fresh) setWriting(true) }, [fresh])
  const ids = [...list, ...(sel ? [sel] : [])].flatMap(t => t.author?.id ?? []).join()
  useEffect(() => { if (ids) loadFaces(db, [...new Set(ids.split(','))]).then(setFaces) }, [db, ids])
  const load = (w: Which, t: Topic | '', before: string | null) => start(async () => {
    const { data, error } = await db.rpc('talks', { which: w, topic: t || null, before, size: TALK_PAGE })
    if (error) { setErr(errorText(error)); return }
    const l = data as Talk[]; setErr(''); setList(before ? [...list, ...l.filter(x => !list.some(y => y.id === x.id))] : l); setMore(w !== 'hot' && l.length >= TALK_PAGE)
  })
  const pick = (w: Which, t: Topic | '') => { setWhich(w); setTopic(t); setSay(''); load(w, t, null) }
  const put = (t: Talk) => { setList(l => l.map(x => x.id === t.id ? t : x)); setSel(s => s?.id === t.id ? t : s) }
  const gone = (id: string, text: string) => { setList(l => l.filter(x => x.id !== id)); setSel(null); setAsking(false); setSay(text) }
  const again = async (id: string) => { const { data } = await db.rpc('talks', { one: id }); const t = (data as Talk[] | null)?.[0]; if (t) put(t); return t }
  const vote = (t: Talk, choice: number) => start(async () => { const { error } = await db.rpc('vote_talk', { talk: t.id, choice }); if (error) setErr(errorText(error)); else setErr(''); await again(t.id) })
  const head = (t: Talk) => <div className="row tkh">{t.author ? <Link href={`/member?id=${t.author.id}`} aria-label={`${t.author.nickname}님의 프로필`}><Avatar value={t.author.character_key} face={faces[t.author.id]} /></Link> : <Anon />}<p><b>{t.author?.nickname ?? '익명'}</b>{t.mine && <> <span className="tag">내 글</span></>}<br /><span className="s">{TOPICS[t.topic]} · {ago(t.created_at)}</span></p></div>
  const poll = (t: Talk) => t.options.length > 0 && <div className="poll" role="group" aria-label="투표">{t.options.map((o, i) => { const n = t.counts?.[i] ?? 0, p = t.counts ? share(t.counts, i) : 0, mine = t.my === i + 1, best = !!t.counts && n > 0 && n === Math.max(...t.counts); return (
      <button key={o} type="button" aria-pressed={mine} disabled={busy || t.ended} className={best ? 'best' : ''} onClick={() => vote(t, i + 1)}>{t.counts && <i style={{ width: `${p}%` }} />}<span>{mine && '✓ '}{o}</span>{t.counts && <em>{p}% · {n}명</em>}</button>) })}
      <p className="s">{t.votes}명 참여{t.ends_at && ` · ${until(t.ends_at)}`}{!t.counts ? ' · 고르면 결과가 보여요' : t.my && !t.ended ? ' · 한 번 더 누르면 취소돼요' : ''}</p></div>
  if (writing) return <TalkForm onClose={() => setWriting(false)} onSaved={async id => { setWriting(false); setSay('올렸어요!'); const { data } = await db.rpc('talks', { one: id }); setSel((data as Talk[] | null)?.[0] ?? null); setWhich('new'); setTopic(''); load('new', '', null); scrollTo(0, 0) }} />
  if (sel) return (
    <><button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => { setSel(null); setSay(''); setAsking(false); if (location.search) history.replaceState(null, '', '/talk') }}>‹ 목록으로</button>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      <article className="card tk">{head(sel)}<h2>{sel.title}</h2>{sel.hidden && <p className="note">신고가 쌓여서 확인할 때까지 나에게만 보여요.</p>}{sel.body && <p className="body">{sel.body}</p>}{poll(sel)}{sel.options.length > 0 && <p className="s">누가 무엇을 골랐는지는 아무에게도 보이지 않아요.</p>}
        <div className="row">{sel.mine ? asking ? <><button type="button" className="go" disabled={busy} onClick={() => start(async () => { const { error } = await db.rpc('delete_talk', { talk: sel.id }); if (error) setErr(errorText(error)); else gone(sel.id, '글을 지웠어요.') })}>댓글까지 모두 지우기</button><button type="button" onClick={() => setAsking(false)}>취소</button></> : <button type="button" className="link" onClick={() => setAsking(true)}>지우기</button> : <Flag kind="talk" item={sel.id} anon={sel.anon} onDone={t => gone(sel.id, t)} />}</div></article>
      <section className="card"><h2>댓글 {sel.notes}</h2><TalkNotes key={sel.id} talk={sel.id} anon={sel.mine && sel.anon} onCount={n => { const id = sel.id; setSel(s => s?.id === id ? { ...s, notes: n } : s); setList(l => l.map(x => x.id === id ? { ...x, notes: n } : x)) }} /></section></>
  )
  return (
    <>
      <button type="button" className="go" onClick={() => { setSay(''); setWriting(true) }}>물어보기</button>
      <div className="row" role="group" aria-label="순서">{([['new', '최신'], ['hot', '인기'], ['mine', '내 글']] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={which === k} onClick={() => pick(k, topic)}>{n}</button>)}</div>
      <div className="row" role="group" aria-label="주제"><button type="button" aria-pressed={!topic} onClick={() => pick(which, '')}>전체</button>{(Object.keys(TOPICS) as Topic[]).map(k => <button key={k} type="button" aria-pressed={topic === k} onClick={() => pick(which, k)}>{TOPICS[k]}</button>)}</div>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {list.map(t => <article key={t.id} className="card tk">{head(t)}<h2><button type="button" onClick={() => { setSel(t); setSay(''); scrollTo(0, 0) }}>{t.title}</button></h2>{t.body && <p className="body cut">{t.body}</p>}{poll(t)}<button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => { setSel(t); setSay(''); scrollTo(0, 0) }}>댓글 {t.notes}</button></article>)}
      {!list.length && !busy && <p className="s">{which === 'mine' ? '아직 쓴 글이 없어요.' : '아직 글이 없어요. 첫 질문을 올려보세요.'}</p>}
      {more && <button type="button" disabled={busy} onClick={() => load(which, topic, list.at(-1)!.created_at)}>더 보기</button>}
    </>
  )
}
