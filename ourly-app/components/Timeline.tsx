'use client'
import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { distance, meters } from '@/lib/course'
import { legKey, goLink, legLink, long, tight, wayOf, WAYS, ways, wayText } from '@/lib/travel'
import type { Way } from '@/lib/travel'
import { PlanPhotos } from './PlanPhotos'
import { useHomes } from './useHomes'
import { useWays } from './useWays'
import { atHome, between, clock, gap, homeName, homeOf, isHome, legsOf, stage, withHome, type Plan } from '@/lib/plan'

/** 하루 일정을 시간 순서대로 이어서 보여준다. 오늘이면 지난 일정은 흐리게, 다음 일정은 진하게 보인다. */
export function Timeline({ plans, today, linked, children }: { plans: Plan[]; today: string; linked: boolean; children?: (p: Plan) => ReactNode }) {
  const [now, setNow] = useState(''), homes = useHomes(), list = withHome(plans, homes), [picked, pick] = useWays()
  useEffect(() => { const f = () => setNow(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' }).format(new Date())); f(); const t = setInterval(f, 30_000); return () => clearInterval(t) }, [])
  const legs = legsOf(list)
  return <ol className="line">{list.map((p, i) => {
    const prev = list[i - 1], b = p.place, leg = legs.find(l => l.key === p.id) ?? null, raw = plans.find(x => x.id === p.id) ?? p, inHome = atHome(raw), house = homeOf(raw, homes), no = b && !inHome ? list.slice(0, i + 1).filter(x => x.place && !isHome(x.place.id)).length : 0, state = now ? stage(list, p, today, now) : '', wait = prev?.at && p.at ? gap(prev, p) : ''
    const way = leg && wayOf(leg.a, leg.b, picked), next = leg && meters(leg.a, leg.b) < 20
    return <li key={p.id} className={state}>
      {(wait || leg) && <div className="s gap">{wait && <p>{wait} 뒤</p>}{leg && (next ? <p>바로 옆이에요</p> : !way ? <p>비행기나 배로 가야 해요</p> : <>
          <LegWay leg={leg} way={way} pick={children ? pick : undefined} /></>)}
        {leg && !next && prev.at && p.at && prev.place && tight(leg.a, leg.b, between(prev, p), picked) && <p className="err">이동 시간을 생각하면 빠듯해요.</p>}</div>}
      <span className="tm2">{p.late && <small>다음 날</small>}{p.at ? clock(p.at) : '시간 미정'}</span><i className={inHome ? 'no hm' : 'no'} aria-hidden="true">{inHome ? <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 2.500 11.500H5V20h5v-5h4v5h5v-8.500h2.500Z" /></svg> : no || ''}</i>
      <div className="x"><p><b>{p.title}</b>{state === 'on' && <> <span className="tag">다음</span></>}</p>
        {((p.place && !inHome) || (linked && !p.mine && p.who)) && <p className="s">{p.place && !inHome && <Link href={`/map?id=${p.place.id}`}>{p.place.name}</Link>}{p.place && !inHome && linked && !p.mine && p.who && ' · '}{linked && !p.mine && p.who && `${p.who}님이 잡음`}</p>}
        {p.memo && <p className="s memo">{p.memo}</p>}{!!p.photos?.length && <PlanPhotos paths={p.photos} title={p.title} />}{house && homes.length > 1 && <p className="s">{homeName(house, homes)}</p>}{children && house && !house.at && <p className="s">{house.mine ? <><Link href="/settings#home">집 위치를 정하면</Link> 이동 시간도 보여요.</> : `${house.name}님이 집 위치를 함께 쓰면 이동 시간도 보여요.`}</p>}{children?.(raw)}</div></li>
  })}</ol>
}
type Leg = ReturnType<typeof legsOf>[number]
/** 고른 방법 하나만 보여주고, 누르면 셋 중에서 바꾼다. */
function LegWay({ leg, way, pick }: { leg: Leg; way: { way: Way; min: number }; pick?: (leg: string, way: Way) => void }) {
  const [open, setOpen] = useState(false), far = `직선 ${distance(meters(leg.a, leg.b))}`
  if (open && pick) return <><p>어떻게 갈까요?</p><div className="ways" role="group" aria-label={`${leg.a.name}에서 ${leg.b.name}까지 가는 방법`}>{ways(leg.a, leg.b).map(w => <button key={w.way} type="button" aria-pressed={w.way === way.way} onClick={() => { pick(legKey(leg.a, leg.b), w.way); setOpen(false) }}><small>{WAYS.find(([k]) => k === w.way)![1]}</small>{long(w.min)}</button>)}</div></>
  return <p className="legway">{pick ? <button type="button" aria-expanded={false} aria-label={`${wayText(way)}, 가는 방법 바꾸기`} onClick={() => setOpen(true)}>{wayText(way)} ▾</button> : <b>{wayText(way)}</b>}<span>{far}{!isHome(leg.b.id) && <> · <a href={isHome(leg.a.id) ? goLink(leg.b) : legLink(leg.a, leg.b, way.way)} target="_blank" rel="noopener noreferrer">길찾기</a></>}</span></p>
}
