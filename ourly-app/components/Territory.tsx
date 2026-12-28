'use client'
import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { korean } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import { day, need, paint, type Mine, type Region, type Spot, type Team } from '@/lib/territory'
import { CharacterImage } from './CharacterImage'

type Shape = { n: string; r: string; x: number; y: number; d: string }
const Face = ({ t }: { t: Team }) => <span className="ava" style={{ background: paint(t) }}>{t.character_key ? <CharacterImage value={t.character_key} /> : <b className="q">?</b>}</span>
const who = (t: Team) => `${t.duo ? '둘이' : '혼자'}${t.ours ? ' · 나' : ''}`
export function Territory({ map, linked }: { map: Spot[]; linked: boolean }) {
  const db = useMemo(() => createClient(), []), [shapes, setShapes] = useState<Shape[]>([]), [view, setView] = useState<'map' | 'mine'>('map')
  const [sel, setSel] = useState(map.find(m => m.owner.ours)?.region ?? map[0]?.region ?? '서울'), [now, setNow] = useState<Region | null>(null), [tab, setTab] = useState<'ranks' | 'month' | 'log'>('ranks'), [mine, setMine] = useState<Mine | null>(null), [err, setErr] = useState('')
  useEffect(() => { fetch('/korea.json').then(r => r.json()).then(setShapes, () => {}) }, [])
  const load = useCallback(async (reg: string) => { const { data, error } = await db.rpc('territory', { reg }); return { data: data as Region, error } }, [db])
  useEffect(() => { let gone = false; setNow(null); load(sel).then(({ data, error }) => { if (gone) return; if (error) setErr(errorText(error)); else { setNow(data); setErr('') } }); return () => { gone = true } }, [sel, load])
  useEffect(() => { if (view === 'mine' && !mine) db.rpc('my_territory').then(({ data, error }) => error ? setErr(errorText(error)) : setMine(data as Mine)) }, [view, mine, db])
  const at = (r: string) => map.find(m => m.region === r)?.owner, sido = sel.split(' ')[0], areas = [...new Set(shapes.map(s => s.r))]
  const label = shapes.filter(s => !(s.r === '전남광주' && s.n === '광주'))
  return (
    <>
      <p>동네마다 점수가 가장 높은 회원이 지도를 차지해요. 점수는 초기화되지 않고 계속 쌓여요.</p>
      <div className="row"><button type="button" aria-pressed={view === 'map'} onClick={() => setView('map')}>점령 지도</button><button type="button" aria-pressed={view === 'mine'} onClick={() => setView('mine')}>내 기록</button></div>
      {err && <p className="err" role="alert">{err}</p>}
      {view === 'map' ? <>
        <div className="land"><svg viewBox="2700 700 7900 13700" role="img" aria-label="시·도별 점령 지도">
          {shapes.map(s => <path key={s.n} d={s.d} fill={paint(at(s.r))} stroke="var(--sub)" strokeWidth={s.r === sido ? 46 : 16} style={{ cursor: 'pointer' }} onClick={() => setSel(s.r)} />)}
          {shapes.filter(s => s.r === sido).map(s => <path key={s.n} d={s.d} fill="none" stroke="var(--red)" strokeWidth="46" pointerEvents="none" />)}
          {label.map(s => <text key={s.n} x={s.x} y={s.y + (at(s.r) ? 420 : 110)} pointerEvents="none">{s.r === '전남광주' ? '전남광주' : s.n}</text>)}</svg>
          {label.map(s => { const o = at(s.r); return o && <span key={s.n} className="pin" style={{ left: `${(s.x - 2700) / 79}%`, top: `${(s.y - 700) / 137}%` }} aria-hidden="true"><img src="/crown.webp" alt="" width={22} height={18} /><Face t={o} /></span> })}</div>
        <label>지역 고르기<select value={sido} onChange={e => setSel(e.target.value)}>{(areas.length ? areas : [sido]).map(r => <option key={r}>{r}</option>)}</select></label>
        {!now ? <p className="s">불러오는 중이에요…</p> : <>
          <section className="card"><h2>{sel}</h2>{sel !== sido && <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => setSel(sido)}>‹ {sido} 전체</button>}
            {now.owner ? <div className="row" style={{ flexWrap: 'nowrap' }}><Face t={now.owner} /><p><b>{now.owner.name}</b> <span className="tag">점령 중</span><br /><span className="s">{now.since && `${korean(day(now.since))}부터`} · {now.top}점</span></p></div> : <p className="s">아직 주인이 없어요. 첫 방문 인증이면 바로 차지해요!</p>}
            <p className="s">{now.owner?.ours ? '지금 이 지역을 점령하고 있어요!' : now.owner ? `${now.mine ? `내 점수는 ${now.mine.score}점이에요. ` : ''}${now.top}점보다 높아지면 점령해요. 방문 인증으로는 ${need(now.top, now.mine?.score ?? 0)}곳이에요.` : ''}</p>
            <Link className="btn" href="/map">장소에서 방문 인증하기</Link></section>
          <div className="row">{([['ranks', '순위'], ['month', '이번 달 활약'], ['log', '점령 이력']] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{n}</button>)}</div>
          {tab === 'log' ? now.log.length ? <ul className="list">{now.log.map((l, i) => <li key={i}><Face t={l} /><span className="x"><b>{l.name}</b><br /><span className="s">{korean(day(l.at))}에 점령했어요</span></span></li>)}</ul> : <p className="s">아직 이력이 없어요.</p>
            : now[tab].length ? <ol className="list rank">{now[tab].map((t, i) => <li key={i}><span className="n">{t.rank}</span><Face t={t} /><span className="x"><b>{t.name}</b> <span className="s">{who(t)}</span>{'holds' in t && Boolean(t.holds) && <> <span className="tag">점령 중</span></>}<span className="bar"><i style={{ width: `${t.score / now[tab][0].score * 100}%`, background: paint(t) }} /></span></span><b>{t.score}점</b></li>)}</ol> : <p className="s">{tab === 'month' ? '이번 달에 쌓은 점수가 아직 없어요.' : '아직 점수를 얻은 회원이 없어요.'}</p>}
          {tab === 'month' && <p className="s">매달 1일에 새로 세고, 점령에는 영향을 주지 않아요.</p>}
          {now.towns.length > 0 && <section className="stack"><h2>{sido} 동네별 주인</h2><div className="tiles towns">{now.towns.map(t => <button key={t.region} type="button" onClick={() => { setSel(t.region); scrollTo(0, 0) }}><Face t={t.owner} /><b>{t.region.split(' ')[1]}</b><span className="s">{t.owner.name}</span></button>)}</div></section>}</>}
        <details className="card"><summary>점수는 이렇게 쌓여요</summary><ul><li><b>방문 인증 10점:</b> 장소 200m 안에서 인증해요. 같은 장소는 한 번만, 하루 5곳까지예요.</li><li><b>받은 좋아요 1점:</b> 장소를 적은 공개 글이 받은 좋아요예요. 글 하나에 30점까지예요.</li><li>연결한 회원은 둘이 한 팀, 아니면 혼자 겨뤄요.</li><li>주인보다 점수가 <b>더 높아야</b> 바뀌어요. 같으면 그대로예요.</li><li>좋아요를 취소하거나 글을 내리면 점수도 빠져요.</li></ul></details>
        <p className="s">순위에 이름을 숨기려면 <Link href="/settings">마이</Link>에서 바꿀 수 있어요. 지도 경계는 통계청 2018년 자료이고, 울릉도와 독도는 경북에 들어가요.</p>
      </> : !mine ? <p className="s">불러오는 중이에요…</p> : <>
        <p className="s">{linked ? '둘이 한 팀으로 참여하고 있어요.' : '혼자 참여하고 있어요. 상대방과 연결하면 둘의 점수를 합쳐요.'}</p>
        <div className="two">{[['누적 점수', `${mine.visits * 10 + mine.likes}점`], ['방문 인증', `${mine.visits}곳`], ['받은 좋아요', `${mine.likes}점`], ['점령 횟수', `${mine.times}번`]].map(([a, b]) => <div className="card" style={{ gap: 2 }} key={a}><span className="s">{a}</span><b className="big">{b}</b></div>)}</div>
        <section className="card"><h2>지금 점령한 곳</h2>{mine.owned.length ? <ul className="list">{mine.owned.map(o => <li key={o.region}><span className="x"><b>{o.region}</b><br /><span className="s">{korean(day(o.since))}부터</span></span><button type="button" onClick={() => { setView('map'); setSel(o.region) }}>보기</button></li>)}</ul> : <p className="s">아직 점령한 곳이 없어요. 장소를 열고 현장에서 방문 인증을 해보세요.</p>}</section>
        {mine.recent.length > 0 && <section className="card"><h2>방문 인증 기록</h2><ul className="list">{mine.recent.map((v, i) => <li key={i}><span className="x"><b>{v.name}</b><br /><span className="s">{[v.area.split(', ').at(-1), korean(v.day)].filter(Boolean).join(' · ')}</span></span><b>+10</b></li>)}</ul></section>}</>}
    </>
  )
}
