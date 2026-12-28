'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { korean } from '@/lib/dates'
import { KoreaMap } from './KoreaMap'
import type { Place } from '@/lib/place'
import { filled, shade, SIDO } from '@/lib/recent'

/** 다녀온 곳만큼 색이 차는 지도. 점령 점수와는 상관없다. */
export function OurMap({ places, linked }: { places: Place[]; linked: boolean }) {
  const { areas, lost } = useMemo(() => filled(places), [places]), done = SIDO.filter(s => areas[s])
  const [sel, setSel] = useState([...done].sort((a, b) => areas[b].n - areas[a].n)[0] ?? '')
  const us = linked ? '우리' : '내', [sido, town] = sel.split(' '), towns = Object.entries(areas[sido]?.towns ?? {}).filter(([t]) => !town || t === town).sort((a, b) => b[1].length - a[1].length), all = done.reduce((n, s) => n + Object.keys(areas[s].towns).length, 0)
  const count = (r: string) => { const [s, t] = r.split(' '); return t ? areas[s]?.towns[t]?.length ?? 0 : areas[s]?.n ?? 0 }
  return (
    <>
      <section className="card"><div className="row sp"><h2>{us}가 채운 지도</h2><b>{done.length}/{SIDO.length}</b></div><span className="bar"><i style={{ width: `${done.length / SIDO.length * 100}%` }} /></span>
        <p className="s">{places.length ? `다녀온 곳 ${places.length}곳 · ${all}개 동네를 채웠어요. ${linked ? '우리만' : '나만'} 볼 수 있어요.` : '다녀온 곳이 생기면 그 지역에 색이 차요.'}</p></section>
      <KoreaMap label={`다녀온 지역: ${done.join(', ') || '아직 없음'}`} sel={sel} fill={r => shade(count(r))} onPick={r => setSel(r)} note={r => count(r) ? ` ${count(r)}` : ''} />
      <p className="s" style={{ textAlign: 'center' }}>지역을 누르거나 확대하면 다녀온 동네까지 보여요.</p>
      <div className="row legend" aria-hidden="true">{[[1, '1곳~'], [3, '3곳~'], [6, '6곳~'], [10, '10곳~']].map(([n, t]) => <span key={n}><i style={{ background: shade(Number(n)) }} />{t}</span>)}</div>
      <label>지역 고르기<select value={sido} onChange={e => setSel(e.target.value)}><option value="">골라주세요</option>{SIDO.map(s => <option key={s} value={s}>{s}{areas[s] ? ` · ${areas[s].n}곳` : ''}</option>)}</select></label>
      {sel && <section className="card"><h2>{sel}</h2>{town && <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => setSel(sido)}>‹ {sido} 전체</button>}{towns.length ? towns.map(([t, list]) => <div key={t} className="stack" style={{ gap: 6 }}><p><b>{t}</b> <span className="s">{list.length}곳</span></p><ul className="places went">{list.map(p => <li key={p.id}><Link href={`/map?id=${p.id}`}><span className="dot" style={{ background: '#f58bab' }} /><span><b>{p.name}</b><br /><span className="s">{korean(p.visited_on!)}</span></span></Link></li>)}</ul></div>) : <p className="s">아직 비어 있어요. 이곳으로 데이트 가볼까요?</p>}</section>}
      <Link className="btn go" href="/feed?new=1">다녀온 곳 피드에 올리기</Link>
      <p className="s">피드 글에 장소를 넣거나 지도에서 다녀온 날을 적으면 채워져요. 점령과는 따로예요.{lost > 0 && ` 주소를 모르는 ${lost}곳은 지도에 넣지 못했어요.`}</p>
    </>
  )
}
