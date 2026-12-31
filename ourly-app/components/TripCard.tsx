'use client'
import { useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { daysBetween, korean } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { lines } from '@/lib/memo'
import type { Plan } from '@/lib/plan'
import { createClient } from '@/lib/supabase/client'
import { nights, tripDays, type Trip } from '@/lib/trip'

/** 여행 한눈에 보기. 날짜를 누르면 그날 일정으로 간다. */
export function TripCard({ t, day, today, plans, onDay, onEdit, onGone }: { t: Trip; day: string; today: string; plans: Plan[]; onDay: (d: string) => void; onEdit: () => void; onGone: () => void }) {
  const db = useMemo(() => createClient(), []), router = useRouter(), [busy, start] = useTransition(), [err, setErr] = useState(''), [item, setItem] = useState(''), [asking, ask] = useState(false), [open, setOpen] = useState(false)
  const run = (name: string, args: object, then?: () => void) => start(async () => { const { error } = await db.rpc(name, args); if (error) setErr(errorText(error)); else { setErr(''); then?.() } router.refresh() })
  const left = daysBetween(today, t.start), pack = t.memo ? lines(t.memo.body) : [], todo = pack.filter(l => !l.done), show = [...todo, ...pack.filter(l => l.done)].slice(0, open ? undefined : 8)
  return <section className="card trip" aria-label={`여행 ${t.title}`}>
    <div className="row sp" style={{ flexWrap: 'nowrap', alignItems: 'start' }}><div><p className="s">🧳 여행 · {nights(t)}</p><h2>{t.title}</h2><p className="s">{korean(t.start)}{t.end !== t.start && ` ~ ${korean(t.end)}`}</p></div><span className="tag">{left > 0 ? `D-${left}` : today <= t.end ? '여행 중' : '다녀왔어요'}</span></div>
    {t.stay && <p><span className="s">숙소</span><br /><b>{t.stay}</b> <a className="s" href={`https://map.naver.com/p/search/${encodeURIComponent(t.stay)}`} target="_blank" rel="noopener noreferrer">지도에서 찾기</a></p>}
    <div className="tdays" role="group" aria-label="여행 날짜">{tripDays(t).map((d, i) => { const n = plans.filter(p => p.day === d).length; return <button key={d} type="button" aria-pressed={d === day} onClick={() => onDay(d)}><small>{i + 1}일차</small>{+d.slice(5, 7)}/{+d.slice(8)}<small>{n ? `일정 ${n}개` : '비어 있음'}</small></button> })}</div>
    {t.memo ? <div className="stack" style={{ gap: 6 }}><div className="row sp"><h3>준비물{pack.length > 0 && <span className="s"> {pack.length - todo.length}/{pack.length}</span>}</h3><Link className="more" href="/memo">메모장 ›</Link></div>
      {show.map(l => <label key={`${l.n}${l.text}`} className="check"><input type="checkbox" checked={l.done} disabled={busy} onChange={() => run('tick_memo', { memo: t.memo!.id, line: l.n, item: l.text, done: !l.done })} /><span className={l.done ? 'done' : ''}>{l.text}</span></label>)}
      {pack.length > show.length && <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => setOpen(true)}>모두 보기 ({pack.length})</button>}
      {pack.length > 0 && !todo.length && <p className="s">다 챙겼어요!</p>}
      <form className="row addline" onSubmit={e => { e.preventDefault(); if (item.trim()) run('add_memo_line', { memo: t.memo!.id, item: item.trim() }, () => setItem('')) }}><input value={item} maxLength={100} onChange={e => setItem(e.target.value)} placeholder="+ 챙길 것 추가" aria-label="챙길 것" />{item.trim() && <button disabled={busy}>추가</button>}</form></div>
      : <button type="button" disabled={busy} onClick={() => run('save_trip', { title: t.title, start_on: t.start, end_on: t.end, stay: t.stay, trip: t.id, pack: true })}>준비물 메모 만들기</button>}
    {err && <p className="err" role="alert">{err}</p>}
    {asking ? <><p>여행을 지울까요? 일정과 준비물 메모는 남아요.</p><div className="row"><button type="button" className="go" disabled={busy} onClick={() => run('delete_trip', { trip: t.id }, onGone)}>지우기</button><button type="button" onClick={() => ask(false)}>취소</button></div></>
      : <div className="row"><button type="button" className="link" onClick={onEdit}>여행 바꾸기</button><button type="button" className="link" onClick={() => ask(true)}>지우기</button></div>}
  </section>
}
/** 여행 잡기와 고치기 */
export function TripForm({ now, day, linked, onClose, onSaved }: { now?: Trip; day: string; linked: boolean; onClose: () => void; onSaved: (text: string, day: string) => void }) {
  const [title, setTitle] = useState(now?.title ?? ''), [from, setFrom] = useState(now?.start ?? day), [to, setTo] = useState(now?.end ?? day), [stay, setStay] = useState(now?.stay ?? ''), [pack, setPack] = useState(!now), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const save = async () => {
    if (!title.trim()) { setErr('여행 이름을 적어주세요.'); return }
    if (to < from) { setErr('돌아오는 날을 떠나는 날 뒤로 골라주세요.'); return }
    setBusy(true); setErr('')
    const { error } = await createClient().rpc('save_trip', { title, start_on: from, end_on: to, stay, pack, trip: now?.id ?? null })
    if (error) { setErr(error.code === 'PGRST202' ? '여행을 아직 준비하는 중이에요. 조금 뒤에 다시 해주세요.' : errorText(error)); setBusy(false); return }
    onSaved(now ? '여행을 바꿨어요.' : '여행을 잡았어요!', from)
  }
  return <form className="card" onSubmit={e => { e.preventDefault(); save() }}><h2>{now ? '여행 바꾸기' : '여행 잡기'}</h2>
    <label>어디로 가나요?<input value={title} maxLength={40} onChange={e => { setTitle(e.target.value); setErr('') }} placeholder="예: 부산 여행" /></label>
    <div className="two"><label>떠나는 날<input type="date" required value={from} onChange={e => { setFrom(e.target.value); if (to < e.target.value) setTo(e.target.value) }} /></label><label>돌아오는 날<input type="date" required value={to} min={from} onChange={e => setTo(e.target.value)} /></label></div>
    <p className="s">{from && to >= from ? nights({ start: from, end: to }) : ''}</p>
    <label>숙소 (선택)<input value={stay} maxLength={100} onChange={e => setStay(e.target.value)} placeholder="예: 광안리 ○○호텔" /></label>
    {!now?.memo && <label className="check"><input type="checkbox" checked={pack} onChange={e => setPack(e.target.checked)} />준비물 체크리스트도 만들기</label>}
    <p className="s">날마다 할 일은 달력에서 그날을 눌러 일정으로 넣어요. {linked ? '우리 둘만' : '나만'} 볼 수 있어요.</p>
    {err && <p className="err" role="alert">{err}</p>}
    <div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : now ? '저장' : '여행 잡기'}</button><button type="button" disabled={busy} onClick={onClose}>취소</button></div></form>
}
