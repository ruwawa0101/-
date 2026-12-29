'use client'
import { useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { legLink, legText, tight } from '@/lib/travel'
import { between, clock, gap, inTime, stage, type Plan } from '@/lib/plan'

/** 하루 일정을 시간 순서대로 이어서 보여준다. 오늘이면 지난 일정은 흐리게, 다음 일정은 진하게 보인다. */
export function Timeline({ plans, today, linked, children }: { plans: Plan[]; today: string; linked: boolean; children?: (p: Plan) => ReactNode }) {
  const [now, setNow] = useState(''), list = inTime(plans)
  useEffect(() => { const f = () => setNow(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit' }).format(new Date())); f(); const t = setInterval(f, 30_000); return () => clearInterval(t) }, [])
  return <ol className="line">{list.map((p, i) => {
    const prev = list[i - 1], a = list.slice(0, i).findLast(x => x.place)?.place, b = p.place, leg = a && b && a.id !== b.id ? { a, b } : null, no = b ? list.slice(0, i + 1).filter(x => x.place).length : 0, state = now ? stage(list, p, today, now) : '', wait = prev?.at && p.at ? gap(prev.at, p.at) : ''
    return <li key={p.id} className={state}>
      {(wait || leg) && <div className="s gap">{wait && <p>{wait} 뒤</p>}{leg && <p>{legText(leg.a, leg.b)} <a href={legLink(leg.a, leg.b)} target="_blank" rel="noopener noreferrer">길찾기</a></p>}
        {leg && prev.at && p.at && prev.place && tight(leg.a, leg.b, between(prev.at, p.at)) && <p className="err">이동 시간을 생각하면 빠듯해요.</p>}</div>}
      <span className="tm2">{p.at ? clock(p.at) : '시간 미정'}</span><i className="no" aria-hidden="true">{no || ''}</i>
      <div className="x"><p><b>{p.title}</b>{state === 'on' && <> <span className="tag">다음</span></>}</p>
        {(p.place || (linked && !p.mine && p.who)) && <p className="s">{p.place && <Link href={`/map?id=${p.place.id}`}>{p.place.name}</Link>}{p.place && linked && !p.mine && p.who && ' · '}{linked && !p.mine && p.who && `${p.who}님이 잡음`}</p>}
        {p.memo && <p className="s">{p.memo}</p>}{children?.(p)}</div></li>
  })}</ol>
}
