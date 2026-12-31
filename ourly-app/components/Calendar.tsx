'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { addAnniversary, deleteAnniversary, saveMainDay, saveSince, saveWed } from '@/app/actions'
import { addDays, korean, type Upcoming } from '@/lib/dates'
import { cells, googleLink, monthMarks, weekOf, nextMonth, type Mark } from '@/lib/recent'
import { errorText } from '@/lib/errors'
import { atHome, clock, homeName, homeOf, inTime, nightOf, legsOf, sweep, withHome, type Home, type Plan, type Share } from '@/lib/plan'
import { createClient } from '@/lib/supabase/client'
import { ActionForm } from './ActionForm'
import { dayTotal, routeLink } from '@/lib/travel'
import { useHomes } from './useHomes'
import { useWays } from './useWays'
import { CourseMap } from './CourseMap'
import { DayShare } from './DayShare'
import { Fold, useFold } from './Fold'
import { useKinds } from './Kinds'
import { Timeline } from './Timeline'
import { TripCard, TripForm } from './TripCard'
import { KeepTix } from './KeepTix'
import { tripOn, type Trip } from '@/lib/trip'
import { PlanForm } from './PlanForm'

type Props = { trips: Trip[]; uid: string; source: Parameters<typeof monthMarks>[0]; today: string; adding: boolean; focus?: string; at: { id: string; name: string } | null; ours: { id: string; name: string }[]; linked: boolean; rep: boolean; shares: Share[]; main: 'since' | 'wed'; next: Upcoming[] }
const KIND: Record<Mark['kind'], string> = { plan: '데이트 일정', day: '기념일', course: '코스', visit: '다녀온 곳' }
export function Calendar({ trips, uid, source, today, adding, focus, at, ours, linked, rep, shares, main, next }: Props) {
  const [ym, setYm] = useState((focus ?? today).slice(0, 7)), [day, setDay] = useState(focus ?? today), form = useRef<HTMLDivElement>(null), router = useRouter()
  const [edit, setEdit] = useState<Plan | 'new' | null>(adding ? 'new' : null), [spot, setSpot] = useState(at), [tripEdit, setTripEdit] = useState<Trip | 'new' | null>(null), [asking, ask] = useState(''), [say, setSay] = useState(''), [err, setErr] = useState('')
  const { of } = useKinds(), where = (id?: string) => source.plans?.find(p => p.id === id)
  const [picked] = useWays(), homes = useHomes()
  useEffect(() => { sweep(createClient()).catch(() => {}) }, [])
  const [full, setFull] = useFold('cal-month', true), [seeMap, setSeeMap] = useFold('cal-map', true)
  const marks = full ? monthMarks(source, ym) : Object.assign({}, ...[...new Set(weekOf(day).map(d => d.slice(0, 7)))].map(m => monthMarks(source, m))) as ReturnType<typeof monthMarks>, list = marks[day] ?? [], own = inTime(list.flatMap(m => m.plan ?? [])), plans = nightOf(source.plans ?? [], day), rest = list.filter(m => !m.plan), stops = plans.flatMap(p => p.place ?? []), route = routeLink(stops), moves = dayTotal(legsOf(withHome(plans, homes)), picked), stay = plans.some(atHome)
  useEffect(() => { if (adding) { setEdit('new'); setSpot(at) } }, [adding, at?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const tripBox = useRef<HTMLDivElement>(null)
  useEffect(() => { if (tripEdit) tripBox.current?.scrollIntoView({ block: 'start' }) }, [tripEdit])
  // 저장한 뒤 상대방 휴대폰에 알림이 가는지도 알려준다.
  const tell = async (text: string) => { setSay(text); if (!linked) return; const { data } = await createClient().rpc('partner_push'), who = homes.find(h => !h.mine)?.name ?? '상대방'; if (typeof data === 'boolean') setSay(`${text} ${data ? `${who}님 휴대폰에도 곧 알림이 가요.` : `${who}님은 알림이 꺼져 있어서, 앱을 열면 볼 수 있어요.`}`) }
  useEffect(() => { if (edit) form.current?.scrollIntoView({ block: 'start' }) }, [edit])
  // 앱 안에서 알림을 눌러 다른 일정으로 넘어올 때도 그날을 보여준다.
  useEffect(() => { if (focus) { setYm(focus.slice(0, 7)); setDay(focus) } }, [focus])
  const erase = async (id: string) => { const { error } = await createClient().rpc('delete_plan', { plan: id }); ask(''); if (error) setErr(errorText(error)); else { setErr(''); setSay('일정을 지웠어요.'); router.refresh(); sweep(createClient()).catch(() => {}) } }
  // 접으면 고른 날이 있는 한 주만 보이고, 화살표는 한 주씩 넘긴다.
  const week = full ? cells(ym) : weekOf(day)
  const go = (n: number) => { if (!full) { const d = addDays(day, n * 7); setYm(d.slice(0, 7)); setDay(d); return } const next = nextMonth(ym, n); setYm(next); setDay(today.startsWith(next) ? today : `${next}-01`) }
  const trip = tripOn(trips, day), pickDay = (d: string) => { setYm(d.slice(0, 7)); setDay(d) }
  const follow = day >= today ? plans.filter(p => p.at).at(-1) ?? plans.at(-1) : undefined
  return (
    <>
      <section className="card">
        <div className="row sp"><button type="button" onClick={() => go(-1)} aria-label={full ? '이전 달' : '지난주'}>‹</button><h2 aria-live="polite">{+ym.slice(0, 4)}년 {+ym.slice(5)}월</h2><button type="button" onClick={() => go(1)} aria-label={full ? '다음 달' : '다음 주'}>›</button></div>
        <div className="cal">{[...'일월화수목금토'].map(d => <span key={d}>{d}</span>)}
          {week.map((d, i) => d ? <button key={d} type="button" aria-pressed={d === day} className={[d === today && 'now', tripOn(trips, d) && 'intrip'].filter(Boolean).join(' ')} aria-label={`${korean(d)}${tripOn(trips, d) ? `, ${tripOn(trips, d)!.title}` : ''}${marks[d] ? `, 일정 ${marks[d].length}개` : ''}`} onClick={() => { setDay(d); setYm(d.slice(0, 7)) }}>{+d.slice(8)}<span>{[...new Set(marks[d]?.map(m => m.kind))].map(k => <i key={k} className={k} />)}</span></button> : <i key={i} />)}</div>
        {full && <p className="s legend">{Object.entries(KIND).map(([k, n]) => <span key={k}><i className={k} />{n}</span>)}{trips.length > 0 && <span><i className="tripmark" />여행</span>}</p>}
        <button type="button" className="link foldcal" aria-expanded={full} onClick={() => setFull(!full)}>{full ? '달력 접기 ▲' : '한 달 펼치기 ▼'}</button>
        <h3>{korean(day)}{day === today && ' · 오늘'}{trip && <span className="s"> · 🧳 {trip.title}</span>}</h3>
        {stops.length > 0 && <><button type="button" className="link" style={{ justifySelf: 'start' }} aria-expanded={seeMap} onClick={() => setSeeMap(!seeMap)}>{seeMap ? '지도 접기 ▲' : '지도로 동선 보기 ▼'}</button>{seeMap && <CourseMap stops={stops} />}{stops.length > 1 && <><p className="s">{[`${stops.length}곳${stay ? '과 집' : ''}`, moves].filter(Boolean).join(' · ')} · {seeMap && '지도의 선은 가는 순서예요. '}시간은 거리로 어림한 것이라, 정확한 시간은 길찾기에서 확인해주세요.</p>{route && <a className="btn" href={route} target="_blank" rel="noopener noreferrer">카카오맵에서 전체 길 보기</a>}</>}</>}
        {plans.length > 0 && <Timeline plans={plans} today={today} linked={linked}>{p => asking === p.id ? <div className="row"><button type="button" className="go" onClick={() => erase(p.id)}>지우기</button><button type="button" onClick={() => ask('')}>취소</button></div>
          : <div className="row acts">{p.day <= today && <Link className="link" href={`/feed?new=1&plan=${p.id}`}>사진 올리기</Link>}<details className="more"><summary>더보기</summary><div><button type="button" className="link" onClick={() => setEdit(p)}>바꾸기</button><button type="button" className="link" onClick={() => ask(p.id)}>지우기</button><a className="link" href={googleLink(p.title, p.day, p.at)} target="_blank" rel="noopener noreferrer">구글에 추가</a></div></details></div>}</Timeline>}
        {rest.length ? <ul className="list">{rest.map((m, i) => <li key={m.id ?? i}><span className="x"><b>{m.title}</b><br /><span className="s">{KIND[m.kind]}</span></span>
          {m.kind !== 'visit' && <a className="s" href={googleLink(m.title, day)} target="_blank" rel="noopener noreferrer">구글에 추가</a>}
          {m.id && <ActionForm action={deleteAnniversary} label="삭제" confirm="지울까요?" primary={false}><input type="hidden" name="id" value={m.id} /></ActionForm>}</li>)}</ul> : !plans.length && <p className="s">이날은 아직 비어 있어요.</p>}
        {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
        {!edit && <button type="button" className="go" onClick={() => { setSay(''); setEdit('new') }}>{plans.length && day >= today ? '+ 이어서 일정 추가' : day > today ? `${korean(day)}에 데이트 일정 잡기` : '데이트 일정 잡기'}</button>}
        {!edit && !tripEdit && !trip && day >= today && <button type="button" onClick={() => { setSay(''); setTripEdit('new') }}>🧳 여행 잡기</button>}
      </section>
      <KeepTix plans={source.plans ?? []} today={today} />
      {trip && !tripEdit && <TripCard key={trip.id} t={trip} day={day} today={today} plans={source.plans ?? []} onDay={pickDay} onEdit={() => setTripEdit(trip)} onGone={() => setSay('여행을 지웠어요.')} />}
      <div ref={tripBox} style={{ scrollMarginTop: 12 }}>{tripEdit && <TripForm key={tripEdit === 'new' ? 'new' : tripEdit.id} now={tripEdit === 'new' ? undefined : tripEdit} day={day} linked={linked} onClose={() => setTripEdit(null)} onSaved={(text, d) => { setTripEdit(null); pickDay(d); tell(text); router.refresh(); scrollTo(0, 0) }} />}</div>
      {own.length > 0 && !edit && <DayShare key={day + (shares.find(s => s.day === day)?.state ?? '')} day={day} today={today} plans={own} share={shares.find(s => s.day === day)} linked={linked} rep={rep} />}
      <div ref={form} style={{ scrollMarginTop: 12 }}>{edit && <PlanForm uid={uid} key={edit === 'new' ? 'new' : edit.id} now={edit === 'new' ? undefined : edit} day={follow?.late ? follow.day : day > today ? day : today} follow={follow} at={spot} today={today} ours={ours} linked={linked} onClose={() => { setEdit(null); setSpot(null) }} onSaved={(text, d) => { setEdit(null); setSpot(null); setYm(d.slice(0, 7)); setDay(d); tell(text); router.refresh(); scrollTo(0, 0) }} />}</div>
      <Fold id="cal-next" title="다가오는 날" first note={next[0] && `${next[0].title} · ${next[0].left ? `D-${next[0].left}` : '오늘'}`}>{next.length ? <ul className="list">{next.slice(0, 10).map(e => <li key={e.id ?? e.course ?? e.bucket ?? e.plan ?? e.trip ?? e.title}><span className="d">{e.left ? `D-${e.left}` : '오늘'}</span>{e.plan ? <button type="button" className="nm x" onClick={() => { setYm(e.date.slice(0, 7)); setDay(e.date); scrollTo(0, 0) }}><b>{e.title}</b><span className="s">{korean(e.date)} · {e.at ? clock(e.at) : '시간 미정'}</span><SpotLine p={where(e.plan)} of={of} homes={homes} /></button>
        : e.trip ? <button type="button" className="nm x" onClick={() => { pickDay(e.date); scrollTo(0, 0) }}><b>🧳 {e.title}</b><span className="s">{korean(e.date)} · 여행</span></button> : <span className="x"><b>{e.course ? <Link href={`/courses?id=${e.course}`}>{e.title}</Link> : e.bucket ? <Link href={`/bucket?id=${e.bucket}`}>{e.title}</Link> : e.title}</b><br /><span className="s">{korean(e.date)}{e.course && ' · 데이트 코스'}</span></span>}</li>)}</ul> : <p className="s">일정이나 생일, 만난 날을 등록하면 여기에 모여요.</p>}</Fold>
      <Fold id="cal-add" title="기념일 추가"><ActionForm action={addAnniversary} label="추가"><label>이름<input name="title" required maxLength={30} placeholder="예: 첫 여행" /></label><label>날짜<input type="date" name="date" required defaultValue={day} key={day} /></label><label className="check"><input type="checkbox" name="yearly" defaultChecked />매년 반복</label></ActionForm></Fold>
      <Fold id="cal-since" title="처음 만난 날" first={!source.since} note={source.since && source.since.replaceAll('-', '.')}><ActionForm action={saveSince} label="저장"><label>날짜<input type="date" name="since" max={today} defaultValue={source.since ?? ''} key={source.since ?? ''} /></label></ActionForm><p className="s">디데이와 100일 단위 기념일이 자동으로 채워져요.</p></Fold>
      {linked && <Fold id="wed" title="결혼한 날 (선택)" note={source.wed && source.wed.replaceAll('-', '.')}><ActionForm action={saveWed} label="저장"><label>날짜<input type="date" name="wed" defaultValue={source.wed ?? ''} key={source.wed ?? ''} /></label></ActionForm><p className="s">결혼기념일이 자동으로 채워져요. 앞으로 할 결혼식 날짜를 적으면 남은 날을 세어드려요. 비우고 저장하면 지워져요.</p></Fold>}
      {linked && source.wed && source.wed <= today && <Fold id="cal-main" title="홈에 크게 보여줄 날"><ActionForm action={saveMainDay} label="저장"><fieldset className="who2" key={main}><legend>어느 날부터 셀까요?</legend><label><input type="radio" name="main" value="since" defaultChecked={main !== 'wed'} />처음 만난 날</label><label><input type="radio" name="main" value="wed" defaultChecked={main === 'wed'} />결혼한 날</label></fieldset></ActionForm></Fold>}
    </>
  )
}
/** 장소 종류와 동네 한 줄 */
function SpotLine({ p, of, homes }: { homes: Home[]; p?: Plan; of: ReturnType<typeof useKinds>['of'] }) {
  if (!p) return null
  if (atHome(p)) { const h = homeOf(p, homes); return h && homes.length > 1 ? <span className="s">{homeName(h, homes)}</span> : null }
  if (!p.place) return <span className="s">장소 미정</span>
  const k = p.place.kind ? of(p.place.kind) : null
  return <span className="s spotline">{k && <span className="tag"><i style={{ background: k.color }} />{k.label}</span>}<span>{[p.place.name, p.place.area].filter(Boolean).join(' · ')}</span></span>
}
