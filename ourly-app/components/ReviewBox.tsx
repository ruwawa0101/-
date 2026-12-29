'use client'
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import { homeOk } from '@/lib/home'
import { korean, monthOf } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { MAX_REVIEWS, type Review, type Reviews } from '@/lib/feed'
import type { Place } from '@/lib/place'
import { createClient } from '@/lib/supabase/client'
import { CharacterImage } from './CharacterImage'
import { Flag } from './Flag'

const Stars = ({ n }: { n: number }) => <span className="stars" aria-label={`별점 ${n}점`}>{'★'.repeat(n)}<span aria-hidden="true">{'★'.repeat(5 - n)}</span></span>
/** 모두가 보는 후기. 우리만 보는 버킷 후기와는 따로다. */
export function ReviewBox({ place: p, rep, linked, today, onSaved }: { place: Place; rep: boolean; linked: boolean; today: string; onSaved: (day: string) => void }) {
  const db = useMemo(() => createClient(), []), [data, setData] = useState<Reviews | null>(null), [form, setForm] = useState<{ id: string | null; stars: number; body: string; day: string } | null>(null)
  const [say, setSay] = useState(''), [err, setErr] = useState(''), [asking, ask] = useState(''), [busy, start] = useTransition()
  const load = useCallback(async () => { const { data, error } = await db.rpc('place_reviews', { place: p.id }); if (error) setErr(errorText(error)); else setData(data as Reviews) }, [db, p.id])
  useEffect(() => { load() }, [load])
  if (!data) return err ? <p className="err" role="alert">{err}</p> : null
  const run = (f: () => PromiseLike<{ data: unknown; error: { message: string } | null }>, text: string, day = '') => start(async () => {
    const r = await f()
    if (r.error) { setErr(errorText(r.error)); return }
    setErr(''); setForm(null); ask(''); setSay(r.data === 'waiting' ? '저장했어요. 대표자가 승인하면 모두에게 보여요.' : text); await load(); if (day) onSaved(day)
  })
  const open = (r?: Review) => { setErr(''); setSay(''); setForm(r ? { id: r.id, stars: r.stars, body: r.body, day: r.visited_on } : { id: null, stars: 0, body: '', day: data.list.some(x => x.ours && x.visited_on === today) ? '' : p.ends_on && p.ends_on < today ? p.ends_on : today }) }
  return (
    <section className="card" aria-label="공개 후기">
      <div className="row sp"><h2>후기</h2><p>{data.average ? <><b className="gold">★ {data.average}</b> <span className="s">{data.teams}팀</span></> : <span className="s">아직 후기가 없어요</span>}</p></div>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {form ? <form onSubmit={e => { e.preventDefault(); if (!form.stars) { setErr('별점을 골라주세요.'); return } if (!homeOk([p])) return; run(() => db.rpc('save_review', { place: p.id, stars: form.stars, body: form.body, day: form.day, review: form.id }), form.id ? '후기를 고쳤어요.' : '후기를 남겼어요.', form.day) }}>
        <div role="group" aria-label="별점" className="rate">{[1, 2, 3, 4, 5].map(n => <button key={n} type="button" className={n <= form.stars ? 'on' : ''} aria-label={`${n}점`} aria-pressed={form.stars === n} onClick={() => setForm({ ...form, stars: n })}>★</button>)}</div>
        <label>다녀온 날<input type="date" required value={form.day} min={p.starts_on ?? '2000-01-01'} max={p.ends_on && p.ends_on < today ? p.ends_on : today} onChange={e => setForm({ ...form, day: e.target.value })} /></label>
        <label>후기 (선택)<textarea rows={3} maxLength={300} value={form.body} onChange={e => setForm({ ...form, body: e.target.value })} placeholder="다른 사람에게 도움이 될 이야기를 적어주세요." /></label>
        <p className="s">로그인한 회원 모두가 볼 수 있어요. 날짜를 달리해 {MAX_REVIEWS}번까지 쓸 수 있고, 별점은 한 표로 계산해요.</p>
        <div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : form.id ? '고치기' : '남기기'}</button><button type="button" onClick={() => { setForm(null); setErr('') }}>취소</button></div></form>
        : !p.is_public ? <p className="s">우리만 보는 장소라 공개 후기는 쓸 수 없어요. 장소를 모두에게 공개하면 쓸 수 있어요.</p>
          : data.ours < MAX_REVIEWS ? <button type="button" onClick={() => open()}>{data.ours ? `재방문 후기 쓰기 · ${data.ours}/${MAX_REVIEWS}` : '후기 쓰기'}</button> : <p className="s">이 장소의 후기 {MAX_REVIEWS}번을 모두 썼어요.</p>}
      {!form && data.list.length > 0 && <ul className="revs">{data.list.map(r => <li key={r.id}><span className="ava"><CharacterImage value={r.character_key} /></span><div>
        <p><b>{r.nickname}</b> {r.nth > 1 && <span className="tag">{r.nth}번째 방문</span>} {r.ours && (r.hidden ? <span className="tag">신고로 가려짐</span> : r.waiting ? <span className="tag">승인 기다리는 중</span> : r.down && <span className="tag">내려간 후기</span>)}</p>
        <p><Stars n={r.stars} /> <span className="s">{r.ours ? korean(r.visited_on) : monthOf(r.visited_on)}</span></p>{r.body && <p className="body">{r.body}</p>}
        <div className="row">{r.mine ? <><button type="button" onClick={() => open(r)}>고치기</button><button type="button" onClick={() => ask(r.id)}>지우기</button></> : !r.ours && <Flag kind="review" item={r.id} onDone={t => { setSay(t); load() }} />}</div>
        {asking === r.id && <div className="row"><button type="button" className="go" disabled={busy} onClick={() => run(() => db.rpc('delete_review', { review: r.id }), '후기를 지웠어요.')}>정말 지우기</button><button type="button" onClick={() => ask('')}>취소</button></div>}
        {rep && r.waiting && !r.mine && <div className="row"><button type="button" className="go" disabled={busy} onClick={() => run(() => db.rpc('answer_public', { kind: 'review', item: r.id, agree: true }), '공개했어요.')}>공개 승인</button><button type="button" disabled={busy} onClick={() => run(() => db.rpc('answer_public', { kind: 'review', item: r.id, agree: false }), '공개하지 않기로 했어요.')}>거절</button></div>}</div></li>)}</ul>}
      {linked && !rep && <p className="s">대표자가 승인하면 공개돼요.</p>}
    </section>
  )
}
