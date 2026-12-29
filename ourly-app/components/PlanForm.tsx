'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { addDays, korean } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import type { Place } from '@/lib/place'
import { LATER, reminds, type Plan } from '@/lib/plan'
import { current } from '@/lib/push'
import { createClient } from '@/lib/supabase/client'

type Spot = { id: string; name: string }
type Props = { now?: Plan; day: string; at: Spot | null; today: string; ours: Spot[]; linked: boolean; onClose: () => void; onSaved: (text: string, day: string) => void }
export function PlanForm({ now, day: first, at, today, ours, linked, onClose, onSaved }: Props) {
  const db = useMemo(() => createClient(), []), [title, setTitle] = useState(now?.title ?? ''), [day, setDay] = useState(now?.day ?? first), [time, setTime] = useState(now?.at ?? ''), [spot, setSpot] = useState<Spot | null>(now ? now.place : at), [memo, setMemo] = useState(now?.memo ?? '')
  const [remind, setRemind] = useState(now?.remind ?? [1440, 60, 0]), [after, setAfter] = useState<number | null>(now ? now.open_after : null), [q, setQ] = useState(''), [found, setFound] = useState<Place[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [off, setOff] = useState(false)
  useEffect(() => { current().then(s => setOff(!s || Notification.permission !== 'granted'), () => setOff(true)) }, [])
  useEffect(() => {
    if (!q.trim()) { setFound([]); return }
    let gone = false
    const t = setTimeout(async () => { const { data } = await db.rpc('search_places', { q: q.trim() }); if (!gone) setFound(((data ?? []) as Place[]).slice(0, 6)) }, 300)
    return () => { gone = true; clearTimeout(t) }
  }, [q, db])
  const chips = reminds(time), us = linked ? '우리만' : '나만'
  const save = async () => {
    setBusy(true); setErr('')
    const { error } = await db.rpc('save_plan', { title: title.trim() || (spot ? `${spot.name} 데이트` : '데이트').slice(0, 40), day, at: time || null, place: spot?.id ?? null, memo, remind: remind.filter(n => chips.some(c => c.n === n)), open_after: after, plan: now?.id ?? null })
    if (error) { setErr(errorText(error)); setBusy(false); return }
    onSaved(now ? '일정을 바꿨어요.' : `${korean(day)} 일정을 잡았어요.`, day)
  }
  return (
    <form className="card" id="plan" onSubmit={e => { e.preventDefault(); save() }}>
      <h2>{now ? '일정 바꾸기' : '데이트 일정 잡기'}</h2>
      <label>무엇을 할까요?<input value={title} maxLength={40} onChange={e => setTitle(e.target.value)} placeholder="예: 성수 데이트" /></label>
      <div className="two when"><label>날짜<input type="date" required value={day} min={now && now.day < today ? now.day : today} onChange={e => setDay(e.target.value)} /></label><label>시간 (선택)<input type="time" value={time} onChange={e => setTime(e.target.value)} /></label></div>
      {spot ? <div className="row sp" style={{ flexWrap: 'nowrap' }}><p><span className="s">장소</span><br /><b>{spot.name}</b></p><button type="button" style={{ flex: 'none' }} onClick={() => setSpot(null)}>빼기</button></div>
        : <><label>장소 (선택)<input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="장소 이름으로 찾기" /></label><div className="row">{(q.trim() ? found : ours.slice(0, 6)).map(p => <button key={p.id} type="button" onClick={() => { setSpot({ id: p.id, name: p.name }); setQ('') }}>{p.name}</button>)}</div></>}
      <label>메모 (선택)<input value={memo} maxLength={200} onChange={e => setMemo(e.target.value)} placeholder="예: 6시까지 성수역 3번 출구" /></label>
      <div className="stack" style={{ gap: 8 }}><b>언제 알려드릴까요?</b><div className="row" role="group" aria-label="일정 알림">{chips.map(c => <button key={c.n} type="button" aria-pressed={remind.includes(c.n)} onClick={() => setRemind(l => l.includes(c.n) ? l.filter(x => x !== c.n) : [...l, c.n])}>{c.name}</button>)}</div>
        <p className="s">{time ? '정한 시간에 맞춰 알려드려요.' : '시간을 비우면 아침 9시에 알려드려요.'}{linked && ' 둘 다 받아요.'}</p>
        {off && <p className="note">이 휴대폰은 알림이 꺼져 있어요. <Link href="/settings#push">알림 켜기</Link></p>}</div>
      <div className="stack" style={{ gap: 8 }}><b>다녀온 뒤 사진은 누가 볼까요?</b><div className="row" role="group" aria-label="사진 공개 시점"><button type="button" aria-pressed={after === null} onClick={() => setAfter(null)}>{us}</button>{LATER.map(([n, t]) => <button key={n} type="button" aria-pressed={after === n} onClick={() => setAfter(n)}>{n ? `${t} 공개` : '바로 공개'}</button>)}</div>
        <p className="s">{after === null ? `사진을 올려도 ${us} 볼 수 있어요.` : after === 0 ? '이 일정의 사진을 올리면 바로 모두에게 보여요.' : `이 일정의 사진은 ${korean(addDays(day || today, after))}에 저절로 공개돼요. 그 전에는 ${us} 봐요. 어디에 있는지 바로 알려지지 않아서 안전해요.`} 올릴 때 바꿀 수 있고, 일정 자체는 공개되지 않아요.</p></div>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : now ? '저장' : '일정 잡기'}</button><button type="button" disabled={busy} onClick={onClose}>취소</button></div>
    </form>
  )
}
