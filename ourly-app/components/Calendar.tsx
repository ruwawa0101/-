'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { addAnniversary, deleteAnniversary, saveMainDay, saveSince, saveWed } from '@/app/actions'
import { korean, type Upcoming } from '@/lib/dates'
import { cells, googleLink, monthMarks, nextMonth, type Mark } from '@/lib/recent'
import { errorText } from '@/lib/errors'
import { clock, type Plan } from '@/lib/plan'
import { createClient } from '@/lib/supabase/client'
import { ActionForm } from './ActionForm'
import { PlanForm } from './PlanForm'

type Props = { source: Parameters<typeof monthMarks>[0]; today: string; adding: boolean; focus?: string; at: { id: string; name: string } | null; ours: { id: string; name: string }[]; linked: boolean; main: 'since' | 'wed'; next: Upcoming[] }
const KIND: Record<Mark['kind'], string> = { plan: '데이트 일정', day: '기념일', course: '코스', visit: '다녀온 곳' }
export function Calendar({ source, today, adding, focus, at, ours, linked, main, next }: Props) {
  const [ym, setYm] = useState((focus ?? today).slice(0, 7)), [day, setDay] = useState(focus ?? today), form = useRef<HTMLDivElement>(null), router = useRouter()
  const [edit, setEdit] = useState<Plan | 'new' | null>(adding ? 'new' : null), [spot, setSpot] = useState(at), [asking, ask] = useState(''), [say, setSay] = useState(''), [err, setErr] = useState('')
  const marks = monthMarks(source, ym), list = marks[day] ?? []
  useEffect(() => { if (adding) { setEdit('new'); setSpot(at) } }, [adding, at?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (edit) form.current?.scrollIntoView({ block: 'start' }) }, [edit])
  // 앱 안에서 알림을 눌러 다른 일정으로 넘어올 때도 그날을 보여준다.
  useEffect(() => { if (focus) { setYm(focus.slice(0, 7)); setDay(focus) } }, [focus])
  const erase = async (id: string) => { const { error } = await createClient().rpc('delete_plan', { plan: id }); ask(''); if (error) setErr(errorText(error)); else { setErr(''); setSay('일정을 지웠어요.'); router.refresh() } }
  const go = (n: number) => { const next = nextMonth(ym, n); setYm(next); setDay(today.startsWith(next) ? today : `${next}-01`) }
  return (
    <>
      <section className="card">
        <div className="row sp"><button type="button" onClick={() => go(-1)} aria-label="이전 달">‹</button><h2 aria-live="polite">{+ym.slice(0, 4)}년 {+ym.slice(5)}월</h2><button type="button" onClick={() => go(1)} aria-label="다음 달">›</button></div>
        <div className="cal">{[...'일월화수목금토'].map(d => <span key={d}>{d}</span>)}
          {cells(ym).map((d, i) => d ? <button key={d} type="button" aria-pressed={d === day} className={d === today ? 'now' : ''} aria-label={`${korean(d)}${marks[d] ? `, 일정 ${marks[d].length}개` : ''}`} onClick={() => setDay(d)}>{+d.slice(8)}<span>{[...new Set(marks[d]?.map(m => m.kind))].map(k => <i key={k} className={k} />)}</span></button> : <i key={i} />)}</div>
        <p className="s legend">{Object.entries(KIND).map(([k, n]) => <span key={k}><i className={k} />{n}</span>)}</p>
        <h3>{korean(day)}{day === today && ' · 오늘'}</h3>
        {list.length ? <ul className="list">{list.map((m, i) => m.plan ? <li key={m.plan.id} className="plan"><div className="x"><b>{m.title}</b><br /><span className="s">{m.plan.at ? clock(m.plan.at) : '하루 종일'}{m.plan.place && <> · <Link href={`/map?id=${m.plan.place.id}`}>{m.plan.place.name}</Link></>}{linked && !m.plan.mine && m.plan.who && ` · ${m.plan.who}님이 잡음`}</span>{m.plan.memo && <p className="s">{m.plan.memo}</p>}
            {asking === m.plan.id ? <div className="row"><button type="button" className="go" onClick={() => erase(m.plan!.id)}>지우기</button><button type="button" onClick={() => ask('')}>취소</button></div> : <div className="row">{day <= today && <Link className="btn go" href={`/feed?new=1&plan=${m.plan.id}`}>사진 올리기</Link>}<button type="button" onClick={() => setEdit(m.plan!)}>바꾸기</button><button type="button" onClick={() => ask(m.plan!.id)}>지우기</button><a className="btn" href={googleLink(m.title, day, m.plan.at)} target="_blank" rel="noopener noreferrer">구글에 추가</a></div>}</div></li> : <li key={m.id ?? i}><span className="x"><b>{m.title}</b><br /><span className="s">{KIND[m.kind]}</span></span>
          {m.kind !== 'visit' && <a className="s" href={googleLink(m.title, day)} target="_blank" rel="noopener noreferrer">구글에 추가</a>}
          {m.id && <ActionForm action={deleteAnniversary} label="삭제" confirm="지울까요?" primary={false}><input type="hidden" name="id" value={m.id} /></ActionForm>}</li>)}</ul> : <p className="s">이날은 아직 비어 있어요.</p>}
        {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
        {!edit && <button type="button" className="go" onClick={() => { setSay(''); setEdit('new') }}>{day > today ? `${korean(day)}에 데이트 일정 잡기` : '데이트 일정 잡기'}</button>}
      </section>
      <div ref={form} style={{ scrollMarginTop: 12 }}>{edit && <PlanForm key={edit === 'new' ? 'new' : edit.id} now={edit === 'new' ? undefined : edit} day={day > today ? day : today} at={spot} today={today} ours={ours} linked={linked} onClose={() => { setEdit(null); setSpot(null) }} onSaved={(text, d) => { setEdit(null); setSpot(null); setYm(d.slice(0, 7)); setDay(d); setSay(text); router.refresh(); scrollTo(0, 0) }} />}</div>
      <section className="card"><h2>다가오는 날</h2>{next.length ? <ul className="list">{next.slice(0, 10).map(e => <li key={e.id ?? e.course ?? e.bucket ?? e.plan ?? e.title}><span className="d">{e.left ? `D-${e.left}` : '오늘'}</span><span className="x"><b>{e.course ? <Link href={`/courses?id=${e.course}`}>{e.title}</Link> : e.bucket ? <Link href={`/bucket?id=${e.bucket}`}>{e.title}</Link> : e.plan ? <button type="button" className="nm" onClick={() => { setYm(e.date.slice(0, 7)); setDay(e.date); scrollTo(0, 0) }}>{e.title}</button> : e.title}</b><br /><span className="s">{korean(e.date)}{e.plan && ` · ${e.at ? clock(e.at) : '데이트 일정'}`}{e.course && ' · 데이트 코스'}</span></span></li>)}</ul> : <p className="s">일정이나 생일, 만난 날을 등록하면 여기에 모여요.</p>}</section>
      <section className="card"><h2>기념일 추가</h2><ActionForm action={addAnniversary} label="추가"><label>이름<input name="title" required maxLength={30} placeholder="예: 첫 여행" /></label><label>날짜<input type="date" name="date" required defaultValue={day} key={day} /></label><label className="check"><input type="checkbox" name="yearly" defaultChecked />매년 반복</label></ActionForm></section>
      <section className="card"><h2>처음 만난 날</h2><ActionForm action={saveSince} label="저장"><label>날짜<input type="date" name="since" max={today} defaultValue={source.since ?? ''} key={source.since ?? ''} /></label></ActionForm><p className="s">디데이와 100일 단위 기념일이 자동으로 채워져요.</p></section>
      {linked && <section className="card" id="wed"><h2>결혼한 날 <span className="s">(선택)</span></h2><ActionForm action={saveWed} label="저장"><label>날짜<input type="date" name="wed" defaultValue={source.wed ?? ''} key={source.wed ?? ''} /></label></ActionForm><p className="s">결혼기념일이 자동으로 채워져요. 앞으로 할 결혼식 날짜를 적으면 남은 날을 세어드려요. 비우고 저장하면 지워져요.</p></section>}
      {linked && source.wed && source.wed <= today && <section className="card"><h2>홈에 크게 보여줄 날</h2><ActionForm action={saveMainDay} label="저장"><fieldset className="who2" key={main}><legend>어느 날부터 셀까요?</legend><label><input type="radio" name="main" value="since" defaultChecked={main !== 'wed'} />처음 만난 날</label><label><input type="radio" name="main" value="wed" defaultChecked={main === 'wed'} />결혼한 날</label></fieldset></ActionForm></section>}
    </>
  )
}
