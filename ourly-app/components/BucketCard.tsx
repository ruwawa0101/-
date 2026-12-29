'use client'
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { fill, type Category, type Goal, type Note } from '@/lib/bucket'
import type { Profile } from '@/lib/couple'
import { korean } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import { BucketMore } from './BucketMore'
import { CategoryPick } from './CategoryPick'
import { CharacterImage } from './CharacterImage'
import { Heart } from './Heart'

export type Us = { me: Profile; partner: Profile | null }
type Draft = { id: string | null; day: string; body: string }
type Props = { goal?: Goal | null; place: string; title?: string; us: Us; today: string; onSaved: (day: string) => void; onClose?: () => void; name?: string | null; onGone?: (text: string) => void }

/** onGone이 있으면(버킷 화면) 이름을 붙이고 버킷에서 뺄 수 있다. 한 장소의 버킷 후기. 우리 둘(혼자면 나)에게만 보인다. */
export function BucketCard({ goal, place, title, us: { me, partner }, today, onSaved, onClose, name, onGone }: Props) {
  const db = useMemo(() => createClient(), []), linked = !!partner
  const [notes, setNotes] = useState<Note[] | null>(null), [draft, setDraft] = useState<Draft | null>(null), [asking, ask] = useState('')
  const [err, setErr] = useState(''), [ok, setOk] = useState(''), [busy, start] = useTransition()
  const [cats, setCats] = useState<Category[]>([]), [called, setCalled] = useState<string | null>(null)
  const load = useCallback(async () => {
    const [{ data, error }, c] = await Promise.all([db.rpc('bucket_notes_of', { place }), db.rpc('our_bucket_categories')])
    if (error || c.error) { setErr(errorText(error ?? c.error)); return null }
    setCats(c.data as Category[]); setNotes(data as Note[]); return data as Note[]
  }, [db, place])
  useEffect(() => { load() }, [load])
  if (!notes) return err ? <p className="err" role="alert">{err}</p> : null

  const mine = notes.filter(n => n.mine), state = fill(notes, linked)
  const edit = (d: Partial<Draft> = {}) => { setErr(''); setOk(''); ask(''); setDraft({ id: null, day: today, body: '', ...d }) }
  const run = (f: () => PromiseLike<{ error: { message: string } | null }>, text: string, day = '') => start(async () => {
    const { error } = await f()
    if (error) { setErr(errorText(error)); return }
    setErr(''); setDraft(null); ask(''); setCalled(null)
    const now = fill(await load() ?? [], linked)
    setOk(now === 2 && state !== 2 ? '버킷 완성!' : text)
    onSaved(day)
  })
  const row = (who: Profile, isMe: boolean, n: Note | undefined) => (
    <li key={who.id}><span className={`face ${n ? '' : 'off'}`}><CharacterImage value={who.character_key} /></span><div><b>{who.nickname}</b>{n && <span className="s"> {korean(n.visited_on)}{n.personal && linked && ' · 나만 보기'}</span>}
      {n ? <p className="body">{n.body}</p> : <p className="s">아직 남기지 않았어요</p>}
      {isMe && n && (asking === n.id ? <div className="row"><button type="button" className="go" disabled={busy} onClick={() => run(() => db.from('bucket_notes').delete().eq('id', n.id), '내 후기를 지웠어요.')}>지우기</button><button type="button" onClick={() => ask('')}>취소</button></div>
        : <div className="row">{n.personal && linked && <button type="button" className="go" disabled={busy} onClick={() => run(() => db.rpc('share_bucket_note', { note: n.id }), '이제 둘이 볼 수 있어요.')}>둘이 보기로 바꾸기</button>}
          <button type="button" onClick={() => edit({ id: n.id, day: n.visited_on, body: n.body })}>고치기</button><button type="button" onClick={() => ask(n.id)}>지우기</button></div>)}
      {isMe && !n && !draft && <button type="button" className="go" onClick={() => edit()}>내 후기 남기기</button>}</div></li>)
  const hint = state === 2 ? (linked ? '둘 다 남겨서 채웠어요!' : '다녀와서 채운 곳이에요')
    : state === 1 ? `${partner?.nickname}님의 후기를 기다리고 있어요` : state === 3 ? '내 후기만 남기면 채워져요' : linked ? '둘 다 후기를 남기면 하트가 채워져요' : '다녀와서 후기를 남기면 채워져요'
  return (
    <section className="card" aria-label="버킷리스트">
      <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'start' }}><Heart state={state} size={56} /><div style={{ flex: 1 }}><h2>{title ?? (state === 2 ? '버킷 완성!' : `${linked ? '우리' : '내'} 버킷리스트`)}</h2><p className="s">{hint}</p></div>{onClose && <button type="button" className="link" style={{ flex: 'none' }} onClick={onClose}>닫기</button>}</div>
      {ok && <p role="status"><b>{ok}</b></p>}
      {err && <p className="err" role="alert">{err}</p>}
      {onGone && state === 2 && !draft && <Link className="btn go" href={`/feed?new=1&place=${place}`}>사진으로 남기기</Link>}
      {draft ? <form onSubmit={e => { e.preventDefault(); if (!draft.body.trim()) { setErr('후기를 적어주세요.'); return } run(() => db.rpc('save_bucket_note', { place, day: draft.day, body: draft.body, note: draft.id }), draft.id ? '후기를 고쳤어요.' : linked ? `후기를 남겼어요. ${partner!.nickname}님이 남기면 채워져요.` : '후기를 남겼어요.', draft.day) }}>
        <label>다녀온 날<input type="date" value={draft.day} min="2000-01-01" max={today} required onChange={e => setDraft({ ...draft, day: e.target.value })} /></label>
        <label>{linked && !mine.find(n => n.id === draft.id)?.personal ? '우리끼리 볼 후기' : '나만 볼 후기'}<textarea rows={4} maxLength={300} value={draft.body} onChange={e => setDraft({ ...draft, body: e.target.value })} placeholder="예: 창가 자리가 좋았어. 다음엔 평일에 또 오자!" /></label>
        <p className="s">한 장소에 하나씩 남겨요.</p>
        <div className="row"><button className="go" disabled={busy || !draft.day}>{busy ? '잠시만요…' : draft.id ? '고치기' : '남기기'}</button><button type="button" onClick={() => { setDraft(null); setErr('') }}>취소</button></div></form>
        : <ul className="notes">{row(me, true, mine[0])}{partner && row(partner, false, notes.find(n => !n.mine))}</ul>}
      {!draft && goal !== undefined && <BucketMore item={place} goal={goal ?? undefined} done={state === 2} who={linked && !notes.some(n => !n.mine) ? partner!.nickname : null} onSaved={() => onSaved('')} />}
      {!draft && <CategoryPick cats={cats} value={cats.filter(c => c.places.includes(place)).map(c => c.id)} linked={linked} busy={busy} onPick={(id, n) => run(() => db.rpc('set_bucket_category', { category: id, place }), id ? `'${n}'에 담았어요.` : '카테고리에서 뺐어요.')} />}
      <p className="s">{linked ? '우리 둘만' : '나만'} 볼 수 있어요. 공개 후기와 별점에는 들어가지 않아요.</p>
      {onGone && !draft && (called !== null ? <form className="stack" onSubmit={e => { e.preventDefault(); run(() => db.rpc('name_bucket', { place, title: called }), called.trim() ? '이름을 바꿨어요.' : '장소 이름으로 보여요.') }}><label>버킷 이름<input value={called} maxLength={40} onChange={e => setCalled(e.target.value)} placeholder="예: 온실에서 차 마시기" /></label><p className="s">비워두면 장소 이름만 보여요.</p><div className="row"><button className="go" disabled={busy}>저장</button><button type="button" onClick={() => setCalled(null)}>취소</button></div></form>
        : asking === 'gone' ? <div className="stack note"><p>{linked ? '우리' : '내'} 버킷리스트에서 삭제할까요? 지도에 저장한 것과 다녀온 날, 후기는 그대로 남아요.</p><div className="row"><button type="button" className="go" disabled={busy} onClick={() => start(async () => { const { error } = await db.rpc('remove_bucket', { place }); if (error) setErr(errorText(error)); else onGone('버킷리스트에서 삭제했어요.') })}>삭제하기</button><button type="button" onClick={() => ask('')}>취소</button></div></div>
        : <div className="row"><button type="button" onClick={() => { setErr(''); setOk(''); ask(''); setCalled(name ?? '') }}>{name ? '이름 고치기' : '이름 붙이기'}</button><Link className="btn" href={`/map?id=${place}`}>지도에서 보기</Link><button type="button" onClick={() => { setErr(''); setOk(''); ask('gone') }}>버킷에서 삭제</button></div>)}
    </section>
  )
}
