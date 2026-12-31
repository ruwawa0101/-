'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { addDays, korean } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import type { Place } from '@/lib/place'
import { atHome, homeId, homeName, homeOf, homeTitle, isDawn, isHome, clock, nextAt, reminds, sweep, type Plan } from '@/lib/plan'
import { current } from '@/lib/push'
import { createClient } from '@/lib/supabase/client'
import { AddSpot } from './AddSpot'
import { Many } from './Choose'
import { useHomes } from './useHomes'
import { PlanPics, sendTix, type Tix } from './PlanPics'

type Spot = { id: string; name: string }
type Props = { uid: string; now?: Plan; follow?: Plan; day: string; at: Spot | null; today: string; ours: Spot[]; linked: boolean; onClose: () => void; onSaved: (text: string, day: string) => void }
export function PlanForm({ uid, now, follow, day: first, at, today, ours, linked, onClose, onSaved }: Props) {
  const db = useMemo(() => createClient(), []), [title, setTitle] = useState(now ? atHome(now) ? now.title.replace(/^집( · )?/, '') : now.title : ''), [day, setDay] = useState(now?.day ?? first), [time, setTime] = useState(now ? now.at ?? '' : nextAt(follow?.at ?? null)), [spot, setSpot] = useState<Spot | null>(now ? atHome(now) ? null : now.place : at), [memo, setMemo] = useState(now?.memo ?? '')
  const [remind, setRemind] = useState(now?.remind ?? (follow ? [60] : [1440, 60, 0])), [adding, setAdding] = useState(false), [q, setQ] = useState(''), [found, setFound] = useState<Place[]>([]), [busy, setBusy] = useState(false), [err, setErr] = useState(''), [off, setOff] = useState(false), homes = useHomes(), ready = useRef(false)
  const [tix, setTix] = useState<Tix[]>((now?.photos ?? []).map(path => ({ path, url: '' })))
  // 집 이름은 목록을 받은 뒤에 알 수 있어서, 고치기로 열었을 때 한 번만 채운다.
  useEffect(() => { if (ready.current || !homes.length || !now) return; ready.current = true; const h = homeOf(now, homes); if (h) setSpot(s => s ?? { id: homeId(h), name: homeName(h, homes) }) }, [homes, now])
  useEffect(() => { current().then(s => setOff(!s || Notification.permission !== 'granted'), () => setOff(true)) }, [])
  useEffect(() => {
    if (!q.trim()) { setFound([]); return }
    let gone = false
    const t = setTimeout(async () => { const { data } = await db.rpc('search_places', { q: q.trim() }); if (!gone) setFound(((data ?? []) as Place[]).slice(0, 6)) }, 300)
    return () => { gone = true; clearTimeout(t) }
  }, [q, db])
  const chips = reminds(time), inHome = isHome(spot?.id), house = homes.find(h => homeId(h) === spot?.id)
  const save = async () => {
    setBusy(true); setErr('')
    const sent: string[] = [], old = now?.photos ?? []; let photos: string[] | undefined
    if (tix.length !== old.length || tix.some((t, i) => t.path !== old[i])) try { photos = await sendTix(uid, tix, sent) } catch (e) { if (sent.length) await db.storage.from('photos').remove(sent); setErr((e as Error).message); setBusy(false); return }
    const { error } = await db.rpc('save_plan', { title: inHome ? house?.id === 'me' ? homeTitle(title) : title.trim() || '집' : title.trim() || (spot ? `${spot.name} 데이트` : '데이트').slice(0, 40), day, at: time || null, place: inHome ? null : spot?.id ?? null, memo, remind: remind.filter(n => chips.some(c => c.n === n)), plan: now?.id ?? null, ...(photos && { photos }), ...(house && house.id !== 'me' && { home: house.id }) })
    if (error) { if (sent.length) await db.storage.from('photos').remove(sent); setErr(photos && error.code === 'PGRST202' ? '사진 붙이기를 아직 준비하는 중이에요. 사진을 빼고 저장하거나 조금 뒤에 다시 해주세요.' : errorText(error)); setBusy(false); return }
    if (old.length) sweep(db).catch(() => {})
    onSaved(now ? '일정을 바꿨어요.' : `${korean(day)} 일정을 잡았어요.`, day)
  }
  return (
    <form className="card" id="plan" onSubmit={e => { e.preventDefault(); save() }}>
      <h2>{now ? '일정 바꾸기' : follow ? '이어서 일정 추가' : '데이트 일정 잡기'}</h2>
      {follow && !now && <p className="s">&lsquo;{follow.title}&rsquo; 다음이에요. 시간을 바꾸면 순서도 저절로 바뀌어요.</p>}
      <label>무엇을 할까요?<input value={title} maxLength={40} onChange={e => setTitle(e.target.value)} placeholder="예: 성수 데이트" /></label>
      <div className="two when"><label>날짜<input type="date" required value={day} min={now && now.day < today ? now.day : today} onChange={e => setDay(e.target.value)} /></label><label>시간 (선택)<input type="time" value={time} onChange={e => setTime(e.target.value)} /></label></div>
      {isDawn(time) && day && <p className="note">{korean(day)} <b>새벽 {clock(time).slice(3)}</b>이에요. {korean(addDays(day, -1))} 밤 일정에도 이어서 보여요.</p>}
      {spot ? <><div className="row sp" style={{ flexWrap: 'nowrap' }}><p><span className="s">장소</span><br /><b>{spot.name}</b></p><button type="button" style={{ flex: 'none' }} onClick={() => setSpot(null)}>빼기</button></div>{inHome && <p className="s">주소는 적지 않아도 돼요. 이날 코스를 공개해도 집은 나오지 않아요.{house && !house.at && (house.mine ? <> 이동 시간도 보려면 <Link href="/settings#home">집 위치를 정해주세요.</Link></> : ` ${house.name}님이 집 위치를 함께 쓰면 이동 시간도 보여요.`)}</p>}</>
        : adding ? <AddSpot name={q.trim()} linked={linked} onUse={s => { setSpot(s); setAdding(false); setQ('') }} onClose={() => setAdding(false)} /> : <><label>장소 (선택)<input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="장소 이름으로 찾기" /></label><div className="row">{!q.trim() && homes.map(h => <button key={h.id} type="button" onClick={() => setSpot({ id: homeId(h), name: homeName(h, homes) })}>🏠 {homeName(h, homes)}</button>)}{(q.trim() ? found : ours.slice(0, 6)).map(p => <button key={p.id} type="button" onClick={() => { setSpot({ id: p.id, name: p.name }); setQ('') }}>{p.name}</button>)}</div><button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => setAdding(true)}>찾는 곳이 없나요? 주소로 넣기</button></>}
      <label>메모 (선택)<textarea rows={3} value={memo} maxLength={200} onChange={e => setMemo(e.target.value)} placeholder="예: 5관 J12·J13, 예매번호 1234" /></label>
      <PlanPics value={tix} onChange={setTix} linked={linked} disabled={busy} />
      <div className="stack" style={{ gap: 8 }}><b>언제 알려드릴까요?</b><Many label="일정 알림" none="알리지 않음" value={remind.filter(n => chips.some(c => c.n === n))} list={chips.map(c => [c.n, c.name] as [number, string])} onPick={setRemind} />
        <p className="s">{time ? '정한 시간에 맞춰 알려드려요.' : '시간을 비우면 아침 9시에 알려드려요.'}{linked && ' 둘 다 받아요.'}</p>
        {off && <p className="note">이 휴대폰은 알림이 꺼져 있어요. <Link href="/settings#push">알림 켜기</Link></p>}</div>
      {err && <p className="err" role="alert">{err}</p>}
      <div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : now ? '저장' : '일정 잡기'}</button><button type="button" disabled={busy} onClick={onClose}>취소</button></div>
    </form>
  )
}
