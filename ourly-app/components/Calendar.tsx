'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { addAnniversary, deleteAnniversary, saveMainDay, saveSince, saveWed } from '@/app/actions'
import { korean, type Upcoming } from '@/lib/dates'
import { cells, googleLink, monthMarks, nextMonth, type Mark } from '@/lib/recent'
import { ActionForm } from './ActionForm'

type Props = { source: Parameters<typeof monthMarks>[0]; today: string; adding: boolean; linked: boolean; main: 'since' | 'wed'; next: Upcoming[] }
const KIND: Record<Mark['kind'], string> = { day: '기념일', course: '코스', visit: '다녀온 곳' }
export function Calendar({ source, today, adding, linked, main, next }: Props) {
  const [ym, setYm] = useState(today.slice(0, 7)), [day, setDay] = useState(today), form = useRef<HTMLElement>(null)
  const marks = monthMarks(source, ym), list = marks[day] ?? []
  useEffect(() => { if (adding) form.current?.scrollIntoView({ block: 'center' }) }, [adding])
  const go = (n: number) => { const next = nextMonth(ym, n); setYm(next); setDay(today.startsWith(next) ? today : `${next}-01`) }
  return (
    <>
      <section className="card">
        <div className="row sp"><button type="button" onClick={() => go(-1)} aria-label="이전 달">‹</button><h2 aria-live="polite">{+ym.slice(0, 4)}년 {+ym.slice(5)}월</h2><button type="button" onClick={() => go(1)} aria-label="다음 달">›</button></div>
        <div className="cal">{[...'일월화수목금토'].map(d => <span key={d}>{d}</span>)}
          {cells(ym).map((d, i) => d ? <button key={d} type="button" aria-pressed={d === day} className={d === today ? 'now' : ''} aria-label={`${korean(d)}${marks[d] ? `, 일정 ${marks[d].length}개` : ''}`} onClick={() => setDay(d)}>{+d.slice(8)}<span>{[...new Set(marks[d]?.map(m => m.kind))].map(k => <i key={k} className={k} />)}</span></button> : <i key={i} />)}</div>
        <p className="s legend">{Object.entries(KIND).map(([k, n]) => <span key={k}><i className={k} />{n}</span>)}</p>
        <h3>{korean(day)}{day === today && ' · 오늘'}</h3>
        {list.length ? <ul className="list">{list.map((m, i) => <li key={m.id ?? i}><span className="x"><b>{m.title}</b><br /><span className="s">{KIND[m.kind]}</span></span>
          {m.kind !== 'visit' && <a className="s" href={googleLink(m.title, day)} target="_blank" rel="noopener noreferrer">구글에 추가</a>}
          {m.id && <ActionForm action={deleteAnniversary} label="삭제" confirm="지울까요?" primary={false}><input type="hidden" name="id" value={m.id} /></ActionForm>}</li>)}</ul> : <p className="s">이날은 아직 비어 있어요.</p>}
      </section>
      <section className="card"><h2>다가오는 날</h2>{next.length ? <ul className="list">{next.slice(0, 10).map(e => <li key={e.id ?? e.course ?? e.bucket ?? e.title}><span className="d">{e.left ? `D-${e.left}` : '오늘'}</span><span className="x"><b>{e.course ? <Link href={`/courses?id=${e.course}`}>{e.title}</Link> : e.bucket ? <Link href={`/bucket?id=${e.bucket}`}>{e.title}</Link> : e.title}</b><br /><span className="s">{korean(e.date)}{e.course && ' · 데이트 코스'}</span></span></li>)}</ul> : <p className="s">생일이나 만난 날을 등록하면 여기에 모여요.</p>}</section>
      <section className="card" ref={form}><h2>기념일 추가</h2><ActionForm action={addAnniversary} label="추가"><label>이름<input name="title" required maxLength={30} placeholder="예: 첫 여행" /></label><label>날짜<input type="date" name="date" required defaultValue={day} key={day} /></label><label className="check"><input type="checkbox" name="yearly" defaultChecked />매년 반복</label></ActionForm></section>
      <section className="card"><h2>처음 만난 날</h2><ActionForm action={saveSince} label="저장"><label>날짜<input type="date" name="since" max={today} defaultValue={source.since ?? ''} key={source.since ?? ''} /></label></ActionForm><p className="s">디데이와 100일 단위 기념일이 자동으로 채워져요.</p></section>
      {linked && <section className="card" id="wed"><h2>결혼한 날 <span className="s">(선택)</span></h2><ActionForm action={saveWed} label="저장"><label>날짜<input type="date" name="wed" defaultValue={source.wed ?? ''} key={source.wed ?? ''} /></label></ActionForm><p className="s">결혼기념일이 자동으로 채워져요. 앞으로 할 결혼식 날짜를 적으면 남은 날을 세어드려요. 비우고 저장하면 지워져요.</p></section>}
      {linked && source.wed && source.wed <= today && <section className="card"><h2>홈에 크게 보여줄 날</h2><ActionForm action={saveMainDay} label="저장"><fieldset className="who2" key={main}><legend>어느 날부터 셀까요?</legend><label><input type="radio" name="main" value="since" defaultChecked={main !== 'wed'} />처음 만난 날</label><label><input type="radio" name="main" value="wed" defaultChecked={main === 'wed'} />결혼한 날</label></fieldset></ActionForm></section>}
    </>
  )
}
