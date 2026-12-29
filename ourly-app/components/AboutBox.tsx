'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { MARKS, TYPES, type About } from '@/lib/about'
import { errorText } from '@/lib/errors'
import { SIDO, sidoOf } from '@/lib/recent'
import { createClient } from '@/lib/supabase/client'
import { Mark } from './Mark'

/** 지금 우리는, 사는 동네 */
export function AboutBox({ linked }: { linked: boolean }) {
  const db = useMemo(() => createClient(), []), router = useRouter(), [a, setA] = useState<About | null>(null), [all, setAll] = useState<string[]>([]), [sido, setSido] = useState(''), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  useEffect(() => { db.rpc('my_about').then(({ data }) => setA((data as About | null) ?? { types: [], towns: [], shown: false })) }, [db])
  useEffect(() => { if (sido && !all.length) fetch('/towns.json').then(r => r.json()).then((l: { r: string }[]) => setAll(l.map(x => x.r))).catch(() => {}) }, [sido, all.length])
  if (!a) return null
  const set = (x: Partial<About>) => { setA({ ...a, ...x }); setSay('') }, add = (t: string) => { if (t && !a.towns.includes(t) && a.towns.length < 2) set({ towns: [...a.towns, t] }); setSido('') }
  const save = () => start(async () => { const { error } = await db.rpc('set_about', a); if (error) { setErr(errorText(error)); return } setErr(''); setSay('저장했어요.'); router.refresh() })
  return (
    <section className="card" id="about"><h2>지금 {linked ? '우리는' : '나는'}</h2><p className="s">3개까지 고를 수 있어요.</p>
      <div className="row" role="group" aria-label="소개 고르기">{TYPES.filter(t => linked || !/우리|부부|결혼/.test(t)).map(t => { const on = a.types.includes(t); return <button key={t} type="button" aria-pressed={on} disabled={!on && a.types.length >= 3} onClick={() => set({ types: on ? a.types.filter(x => x !== t) : [...a.types, t] })}>{t}</button> })}</div>
      <b>사는 동네 <span className="s">(선택, 2곳까지)</span></b>
      {a.towns.length > 0 && <div className="row">{a.towns.map(t => <button key={t} type="button" aria-label={`${t} 빼기`} onClick={() => set({ towns: a.towns.filter(x => x !== t) })}>{t} ×</button>)}</div>}
      {a.towns.length < 2 && <div className="two"><label>시·도<select value={sido} onChange={e => setSido(e.target.value)}><option value="">골라주세요</option>{SIDO.map(s => <option key={s}>{s}</option>)}</select></label><label>시·군·구<select value="" disabled={!sido} onChange={e => add(e.target.value)}><option value="">골라주세요</option>{sido && <option value={sido}>{sido} 전체</option>}{all.filter(t => sidoOf(t) === sido).map(t => <option key={t} value={t}>{t.split(' ').slice(1).join(' ')}</option>)}</select></label></div>}
      <label className="check"><input type="checkbox" checked={a.shown} onChange={e => set({ shown: e.target.checked })} />다른 회원에게 보여주기</label><p className="s">{linked ? '켜면 우리 프로필에 보여요. 우리 이름으로 활동할 때만 나오고, 둘 다 바꿀 수 있어요.' : '켜면 내 프로필에 보여요.'} 동네 이름까지만 보이고 자세한 주소는 적지 않아요.</p>
      {err && <p className="err" role="alert">{err}</p>}{say && <p role="status"><b>{say}</b></p>}<button type="button" className="go" disabled={busy} onClick={save}>{busy ? '잠시만요…' : '저장'}</button></section>
  )
}
/** 점령 지도에 꽂히는 모양 */
export function MarkBox({ locked }: { locked: boolean }) {
  const db = useMemo(() => createClient(), []), [n, setN] = useState<number | null>(null), [err, setErr] = useState(''), [busy, start] = useTransition()
  useEffect(() => { db.rpc('my_mark').then(({ data }) => setN((data as number | null) ?? 0)) }, [db])
  if (n === null) return null
  const pick = (v: number) => { const old = n; setN(v); start(async () => { const { error } = await db.rpc('set_mark', { shape: v }); if (error) { setN(old); setErr(errorText(error)) } else setErr('') }) }
  return <section className="card" id="mark"><h2>점령 깃발 모양</h2><div className="row" role="group" aria-label="깃발 모양">{MARKS.map((m, i) => <button key={m} type="button" aria-pressed={n === i} disabled={busy || (locked && i > 0 && i !== n)} onClick={() => pick(i)}><Mark n={i} size={24} /> {m}</button>)}</div>{err && <p className="err" role="alert">{err}</p>}<p className="s">점령한 지역 위에 이 모양이 보여요. 색은 위의 점령 지도 색에서 바꿔요. 연결한 동안에는 대표자가 고른 것이 우리 팀 모양이에요.</p></section>
}
