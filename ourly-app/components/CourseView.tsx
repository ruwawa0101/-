'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import type { State } from '@/app/actions'
import { deleteCourse, finishCourse, saveCourse } from '@/app/courses/actions'
import { distance, length, MAX_STOPS, move, problem, shareText, type Course } from '@/lib/course'
import { daysBetween, korean } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { openLinks, type Place } from '@/lib/place'
import { createClient } from '@/lib/supabase/client'
import { useKinds } from './Kinds'
import { legText, routeLink, total } from '@/lib/travel'
import { CourseMap } from './CourseMap'
import { PublicCourses } from './PublicCourses'
import { ShareCourse } from './ShareCourse'

type Draft = { id?: string; seen?: number; title: string; date: string; stops: Place[] }
type Props = { courses: Course[]; open: string; adding: Place | null; linked: boolean; today: string; fresh?: boolean; pub?: string }
const when = (c: Course, today: string) => {
  if (c.done_on) return `${korean(c.done_on)}에 다녀왔어요`
  if (!c.on_date) return '날짜 미정'
  const n = daysBetween(today, c.on_date)
  return `${korean(c.on_date)} · ${n > 0 ? `D-${n}` : n ? '날짜가 지났어요' : '오늘'}`
}
const summary = (s: Place[]) => [`${s.length}곳`, s.length > 1 && `직선거리 ${distance(length(s))}`, total(s)].filter(Boolean).join(' · ')

export function CourseView({ courses, open, adding, linked, today, fresh, pub = '' }: Props) {
  const router = useRouter()
  const [sel, setSel] = useState(open), [draft, setDraft] = useState<Draft | null>(null), [say, setSay] = useState<State>({}), [tab, setTab] = useState<'plan' | 'done'>('plan')
  const [busy, start] = useTransition()
  const [held, setHeld] = useState(adding) // 지도에서 '코스에 담기'로 넘어온 장소
  const [view, setView] = useState<'ours' | 'hot'>(pub ? 'hot' : 'ours')
  const now = courses.find(c => c.id === sel)
  const edit = (d: Draft) => { setDraft(d); setSay({}); scrollTo(0, 0) }
  const from = (c: Course, extra: Place[] = []): Draft => ({ id: c.id, seen: c.version, title: c.title, date: c.on_date ?? '', stops: [...c.stops, ...extra] })
  const act = (f: () => Promise<State>, then?: () => void) => start(async () => { const r = await f(); setSay(r); if (!r.error) then?.() })
  // 아래 '작성'에서 넘어오면 빈 코스를 연다. 주소를 되돌려 다시 눌러도 열리게 한다.
  useEffect(() => { if (fresh) { setSel(''); edit({ title: '', date: '', stops: [] }); router.replace('/courses', { scroll: false }) } }, [fresh]) // eslint-disable-line react-hooks/exhaustive-deps
  const clear = () => { setHeld(null); router.replace('/courses', { scroll: false }) }

  if (draft) return <Editor first={draft} open={!!courses.find(c => c.id === draft.id)?.is_public} today={today} onClose={() => setDraft(null)} onSaved={(id, r) => { setDraft(null); setSel(id); setTab('plan'); setSay(r); if (held) clear() }} />
  if (now) return <Detail key={now.id + now.version} c={now} linked={linked} today={today} busy={busy} say={say} act={act} edit={() => edit(from(now))} back={(keep = false) => { setSel(''); if (!keep) setSay({}); if (open) router.replace('/courses', { scroll: false }) }} />

  const plan = courses.filter(c => !c.done_on), past = courses.filter(c => c.done_on), list = tab === 'plan' ? plan : past
  return (
    <>
      {!held && <div className="seg" role="group" aria-label="코스"><button type="button" aria-pressed={view === 'ours'} onClick={() => setView('ours')}>{linked ? '우리' : '내'} 코스</button><button type="button" aria-pressed={view === 'hot'} onClick={() => setView('hot')}>인기 코스</button></div>}
      {!held && view === 'hot' ? <PublicCourses open={pub} onCopied={id => { router.refresh(); setView('ours'); setTab('plan'); setSel(id); setSay({ ok: '내 코스에 담았어요. 날짜를 정해보세요.' }); scrollTo(0, 0) }} /> : <>
      {held && <section className="note stack"><p><b>{held.name}</b> 어느 코스에 담을까요?</p>
        {plan.map(c => { const why = c.stops.some(s => s.id === held.id) ? '이미 담겨 있어요' : c.stops.length >= MAX_STOPS ? `${MAX_STOPS}곳이 다 찼어요` : ''; return <button type="button" key={c.id} disabled={!!why} onClick={() => edit(from(c, [held]))}>{c.title}{why && ` · ${why}`}</button> })}
        <div className="row"><button type="button" className="go" onClick={() => edit({ title: '', date: '', stops: [held] })}>새 코스에 담기</button><button type="button" onClick={clear}>취소</button></div></section>}
      {say.ok && <p className="s" role="status">{say.ok}</p>}
      {!held && <button type="button" className="go" onClick={() => edit({ title: '', date: '', stops: [] })}>새 코스 짜기</button>}
      <section className="card">
        <div className="seg" role="group" aria-label="코스 목록"><button type="button" aria-pressed={tab === 'plan'} onClick={() => setTab('plan')}>갈 코스 {plan.length}</button><button type="button" aria-pressed={tab === 'done'} onClick={() => setTab('done')}>다녀온 코스 {past.length}</button></div>
        {list.length ? <ul className="places">{list.map(c => <li key={c.id}><button type="button" onClick={() => { setSel(c.id); setSay({}); scrollTo(0, 0) }}><span><b>{c.title}</b>{(c.waiting || c.is_public) && <> <span className="tag">{c.waiting ? '승인 기다리는 중' : '공개 중'}</span></>}<br /><span className="s">{when(c, today)} · {summary(c.stops)}</span><br /><span className="s">{c.stops.map(s => s.name).join(' → ')}</span></span></button></li>)}</ul>
          : <p className="s">{tab === 'plan' ? `가고 싶은 곳을 이어 첫 코스를 짜보세요.${linked ? ' 만든 코스는 둘이 함께 보고 고칠 수 있어요.' : ''}` : '다녀온 코스가 여기에 모여요.'}</p>}
      </section></>}
    </>
  )
}

type DetailProps = { c: Course; linked: boolean; today: string; busy: boolean; say: State; act: (f: () => Promise<State>, then?: () => void) => void; edit: () => void; back: (keep?: boolean) => void }
function Detail({ c, linked, today, busy, say, act, edit, back }: DetailProps) {
  const { of } = useKinds()
  const [date, setDate] = useState(c.on_date && c.on_date <= today ? c.on_date : today), [asking, ask] = useState(false), [copied, setCopied] = useState('')
  const share = async () => {
    const text = shareText(c, c.on_date && !c.done_on ? korean(c.on_date) : '')
    try {
      if (navigator.share) await navigator.share({ text })
      else { await navigator.clipboard.writeText(text); setCopied('코스를 복사했어요. 메신저에 붙여넣어 주세요.') }
    } catch (e) { if ((e as Error).name !== 'AbortError') setCopied('공유하지 못했어요.') }
  }
  return (
    <>
      <div className="row sp" style={{ flexWrap: 'nowrap', alignItems: 'start' }}><div><h2>{c.title}</h2><p className="s">{when(c, today)} · {summary(c.stops)}</p></div><button type="button" className="link" onClick={() => back()} style={{ flex: 'none' }}>목록으로</button></div>
      {say.ok && <p className="s" role="status">{say.ok}</p>}
      {say.error && <p className="err" role="alert">{say.error}</p>}
      {c.stops.length > 0 && <CourseMap stops={c.stops} />}
      {routeLink(c.stops) && <><a className="btn" href={routeLink(c.stops)} target="_blank" rel="noopener noreferrer">카카오맵에서 전체 길 보기</a><p className="s">지도의 선은 가는 순서예요. 이동 시간은 거리로 어림한 것이라 실제와 다를 수 있어요.</p></>}
      <section className="card"><h2>방문 순서</h2>
        {c.stops.length ? <ol className="stops">{c.stops.map((s, i) => { const l = openLinks(s), no = c.done_on ? '' : problem(s, c.on_date ?? today); return (
          <li key={s.id}><span className="cl">{i + 1}</span><span className="x"><b>{s.name}</b><br /><span className="s">{[of(s.category).label, i > 0 && `앞 장소에서 ${legText(c.stops[i - 1], s)}`, s.checked && '방문 인증'].filter(Boolean).join(' · ')}</span>{no && <><br /><span className="err">{no}</span></>}
            <span className="row"><a href={l.naver} target="_blank" rel="noopener noreferrer">네이버 지도</a><a href={l.kakao} target="_blank" rel="noopener noreferrer">카카오맵</a></span></span></li>) })}</ol> : <p className="s">담긴 장소가 없어졌어요. 코스를 고쳐 새 장소를 담아주세요.</p>}
        <div className="two"><button type="button" onClick={edit}>고치기</button><button type="button" onClick={share}>공유하기</button></div>
        {copied && <p className="s" role="status">{copied}</p>}
      </section>
      {c.done_on && c.stops.length > 0 && <ShareCourse c={c} linked={linked} busy={busy} act={act} />}
      <section className="card">
        {c.done_on ? <button type="button" disabled={busy} onClick={() => act(() => finishCourse(c.id, ''))}>아직 안 다녀왔어요</button>
          : <><h2>다녀왔나요?</h2><div className="row" style={{ flexWrap: 'nowrap', alignItems: 'end' }}><label style={{ flex: 1 }}>다녀온 날<input type="date" value={date} max={today} onChange={e => setDate(e.target.value)} /></label><button type="button" className="go" disabled={busy || !date || !c.stops.length} onClick={() => act(() => finishCourse(c.id, date))}>다녀왔어요</button></div><p className="s">담긴 장소마다 내 방문일도 함께 적어요. 이미 적은 날짜는 바뀌지 않아요.</p></>}
        {c.mine ? asking ? <><p>코스를 지울까요? 저장한 장소와 방문일은 남아요.</p><div className="row"><button type="button" className="go" disabled={busy} onClick={() => act(() => deleteCourse(c.id), () => back(true))}>지우기</button><button type="button" onClick={() => ask(false)}>취소</button></div></>
          : <button type="button" className="link" onClick={() => ask(true)}>코스 지우기</button> : <p className="s">상대방이 만든 코스예요. 함께 고칠 수 있지만 지우기는 만든 사람만 할 수 있어요.</p>}
      </section>
    </>
  )
}

function Editor({ first, open, today, onClose, onSaved }: { first: Draft; open: boolean; today: string; onClose: () => void; onSaved: (id: string, r: State) => void }) {
  const { of } = useKinds()
  const router = useRouter(), db = useMemo(() => createClient(), [])
  const [d, set] = useState(first), [q, setQ] = useState(''), [ours, setOurs] = useState<Place[] | null>(null), [found, setFound] = useState<Place[] | null>(null)
  const [err, setErr] = useState(''), [busy, start] = useTransition()
  const { stops } = d, put = (x: Partial<Draft>) => { set({ ...d, ...x }); setErr('') }
  const dirty = JSON.stringify(d) !== JSON.stringify(first)
  useEffect(() => { db.rpc('our_places').then(({ data, error }) => { if (error) setErr(errorText(error)); setOurs((data ?? []) as Place[]) }) }, [db])
  useEffect(() => {
    const word = q.trim()
    if (!word) { setFound(null); return }
    let gone = false
    const t = setTimeout(async () => {
      const near = stops.at(-1)
      const { data, error } = await db.rpc('search_places', { q: word, ...(near ? { near_lat: near.lat, near_lng: near.lng } : {}) })
      if (!gone) { if (error) setErr(errorText(error)); setFound((data ?? []) as Place[]) }
    }, 300)
    return () => { gone = true; clearTimeout(t) }
  }, [q, db]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!dirty) return
    const stop = (e: BeforeUnloadEvent) => e.preventDefault()
    addEventListener('beforeunload', stop)
    return () => removeEventListener('beforeunload', stop)
  }, [dirty])
  const save = () => start(async () => {
    const r = await saveCourse({ id: d.id, seen: d.seen, title: d.title, date: d.date, places: stops.map(s => s.id) })
    if (r.id) { onSaved(r.id, { ok: r.ok }); return }
    setErr(r.error ?? ''); router.refresh()
  })
  const list = (found ?? ours ?? []).filter(p => !stops.some(s => s.id === p.id)), full = stops.length >= MAX_STOPS
  return (
    <>
      <form className="card" onSubmit={e => { e.preventDefault(); save() }}>
        <h2>{d.id ? '코스 고치기' : '새 코스'}</h2>{open && <p className="note">고쳐서 저장하면 공개가 풀려요. 저장한 뒤 다시 공개할 수 있어요.</p>}
        <label>이름<input value={d.title} onChange={e => put({ title: e.target.value })} required maxLength={40} placeholder="예: 토요일 서울숲 산책" /></label>
        <label>가는 날 (선택)<input type="date" value={d.date} min="2000-01-01" max="2100-01-01" onChange={e => put({ date: e.target.value })} /></label>
        <b>방문 순서{stops.length > 0 && <span className="s"> · {summary(stops)}</span>}</b>
        {stops.length ? <ol className="stops">{stops.map((s, i) => { const no = problem(s, d.date || today); return (
          <li key={s.id}><span className="cl">{i + 1}</span><span className="x"><b>{s.name}</b><br /><span className="s">{[of(s.category).label, i > 0 && `앞 장소에서 ${legText(stops[i - 1], s)}`].filter(Boolean).join(' · ')}</span>{no && <><br /><span className="err">{no}</span></>}</span>
            <span className="mv"><button type="button" aria-label={`${s.name} 앞으로`} disabled={!i} onClick={() => put({ stops: move(stops, i, i - 1) })}>↑</button><button type="button" aria-label={`${s.name} 뒤로`} disabled={i === stops.length - 1} onClick={() => put({ stops: move(stops, i, i + 1) })}>↓</button><button type="button" aria-label={`${s.name} 빼기`} onClick={() => put({ stops: stops.filter(x => x.id !== s.id) })}>×</button></span></li>) })}</ol>
          : <p className="s">아래에서 장소를 골라 담아주세요.</p>}
        {err && <p className="err" role="alert">{err}</p>}
        <div className="row"><button className="go" disabled={busy || !stops.length}>{busy ? '잠시만요…' : '코스 저장'}</button><button type="button" onClick={onClose}>취소</button></div>
      </form>
      {stops.length > 0 && <CourseMap stops={stops} />}
      <section className="card">
        <h2>장소 담기</h2>
        <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="장소 이름으로 찾기" aria-label="코스에 담을 장소 검색" maxLength={30} />
        {full && <p className="s">한 코스에는 {MAX_STOPS}곳까지 담을 수 있어요.</p>}
        {list.length ? <ul className="places">{list.slice(0, 30).map(p => <li key={p.id}><span className="dot" style={{ background: of(p.category).color }} /><span style={{ flex: 1, padding: '10px 0' }}><b>{p.name}</b><br /><span className="s">{[of(p.category).label, p.address].filter(Boolean).join(' · ')}</span></span><button type="button" disabled={full} aria-label={`${p.name} 담기`} onClick={() => { put({ stops: [...stops, p] }); setQ('') }}>담기</button></li>)}</ul>
          : <p className="s">{found?.length ? '이미 담은 장소예요.' : found ? '찾는 장소가 없어요. 지도에서 먼저 추가해주세요.' : ours === null ? '저장한 장소를 불러오는 중이에요…' : ours.length ? '저장한 장소를 모두 담았어요.' : '저장한 장소가 없어요. 이름으로 찾아 담아보세요.'}</p>}
      </section>
    </>
  )
}
