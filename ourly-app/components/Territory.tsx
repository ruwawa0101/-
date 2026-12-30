'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { korean, monthOf } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { signPhotos } from '@/lib/feed'
import { COLORS } from '@/lib/look'
import { createClient } from '@/lib/supabase/client'
import { day, need, paint, type Mine, type Region, type Spot, type Team } from '@/lib/territory'
import { SIDO } from '@/lib/recent'
import { Badge } from './Badge'
import { Mark } from './Mark'
import { KoreaMap } from './KoreaMap'
import { CharacterImage } from './CharacterImage'

const Urls = createContext<Record<string, string>>({})
function Face({ t }: { t: Team }) {
  const url = useContext(Urls)[t.avatar ?? '']
  return <span className="ava" style={{ background: paint(t), ...(t.frame ? { borderColor: COLORS[t.frame], borderWidth: 3 } : {}) }}>{url ? <img src={url} alt="" /> : t.character_key ? <CharacterImage value={t.character_key} /> : <b className="q">?</b>}</span>
}
/** 누르면 그 팀의 프로필로 간다. 익명이거나 볼 수 없는 회원은 눌리지 않는다. */
const Go = ({ t, children }: { t: Team; children: React.ReactNode }) => t.who ? <Link className="goto" href={`/member?id=${t.who}&from=territory`}>{children}</Link> : <span className="goto">{children}</span>
const who = (t: Team) => `${t.duo ? '둘이' : '혼자'}${t.ours ? ' · 나' : ''}`
export function Territory({ map, linked }: { map: Spot[]; linked: boolean }) {
  const db = useMemo(() => createClient(), []), [towns, setTowns] = useState<Spot[]>([]), [view, setView] = useState<'map' | 'mine'>('map')
  const [sel, setSel] = useState('전체'), [now, setNow] = useState<Region | null>(null), [tab, setTab] = useState<'ranks' | 'month' | 'log'>('ranks'), [mine, setMine] = useState<Mine | null>(null), [err, setErr] = useState('')
  useEffect(() => { db.rpc('town_map').then(({ data }) => setTowns((data ?? []) as Spot[])) }, [db])
  const [urls, setUrls] = useState<Record<string, string>>({})
  useEffect(() => {
    const all = [...map.map(m => m.owner), ...towns.map(m => m.owner), ...(now ? [now.owner, ...now.ranks, ...now.month, ...now.log, ...now.towns.map(t => t.owner)] : [])].flatMap(t => t?.avatar ?? [])
    let gone = false
    signPhotos(db, all).then(u => { if (!gone) setUrls(x => ({ ...x, ...u })) })
    return () => { gone = true }
  }, [db, map, towns, now])
  const load = useCallback(async (reg: string) => { const { data, error } = await db.rpc('territory', { reg }); return { data: data as Region, error } }, [db])
  useEffect(() => { let gone = false; setNow(null); load(sel).then(({ data, error }) => { if (gone) return; if (error) setErr(errorText(error)); else { setNow(data); setErr('') } }); return () => { gone = true } }, [sel, load])
  useEffect(() => { if (view === 'mine' && !mine) db.rpc('my_territory').then(({ data, error }) => error ? setErr(errorText(error)) : setMine(data as Mine)) }, [view, mine, db])
  const at = (r: string) => (r.includes(' ') ? towns : map).find(m => m.region === r)?.owner, sido = sel.split(' ')[0]
  return (
    <Urls value={urls}>
      <p>동네마다 점수가 가장 높은 회원이 지도를 차지해요. 점수는 초기화되지 않고 계속 쌓여요.</p>
      <div className="seg" role="group" aria-label="점령"><button type="button" aria-pressed={view === 'map'} onClick={() => setView('map')}>점령 지도</button><button type="button" aria-pressed={view === 'mine'} onClick={() => setView('mine')}>내 기록</button></div>
      {err && <p className="err" role="alert">{err}</p>}
      {view === 'map' ? <>
        <KoreaMap label="점령 지도" sel={sel} fill={r => paint(at(r))} onPick={setSel} mark={r => { const o = at(r); return o && <><Mark n={o.mark} /><Face t={o} /></> }} />
        <p className="s" style={{ textAlign: 'center' }}>지역을 누르거나 확대하면 동네별 주인이 보여요.</p>
        <label>지역 고르기<select value={sido} onChange={e => setSel(e.target.value)}>{['전체', ...SIDO].map(r => <option key={r}>{r}</option>)}</select></label>
        {!now ? <p className="s">불러오는 중이에요…</p> : <>
          {sel === '전체' ? <section className="card"><h2>전국 순위</h2><p className="s">모든 지역에서 쌓은 점수를 합친 순위예요. 지역을 고르거나 지도를 누르면 그 지역의 주인을 볼 수 있어요.</p>{now.mine && <p>우리 순위는 <b>{now.mine.rank}위</b>, {now.mine.score}점이에요.</p>}</section> : <section className="card"><h2>{sel}</h2>{sel !== sido && <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => setSel(sido)}>‹ {sido} 전체</button>}
            {now.owner ? <div className="row" style={{ flexWrap: 'nowrap' }}><Go t={now.owner}><Face t={now.owner} /></Go><p><Go t={now.owner}><b>{now.owner.name}</b></Go> <Badge n={now.owner.tier} /> <span className="tag">점령 중</span><br /><span className="s">{now.since && `${now.owner.ours ? korean(day(now.since)) : monthOf(day(now.since))}부터`} · {now.top}점</span></p></div> : <p className="s">아직 주인이 없어요. 다녀온 곳을 하나만 올려도 바로 차지해요!</p>}
            <p className="s">{now.owner?.ours ? '지금 이 지역을 점령하고 있어요!' : now.owner ? `${now.mine ? `내 점수는 ${now.mine.score}점이에요. ` : ''}${now.top}점보다 높아지면 점령해요. 새로운 곳 ${need(now.top, now.mine?.score ?? 0)}곳이면 돼요.` : ''}</p>
            <Link className="btn" href="/map">장소에서 방문 인증하기</Link><Link className="btn go" href="/feed?new=1">다녀온 곳 피드에 올리기</Link></section>}
          <div className="seg" role="group" aria-label="순위 보기">{([['ranks', '순위'], ['month', '이번 달 활약'], ['log', '점령 이력']] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{n}</button>)}</div>
          {tab === 'log' ? now.log.length ? <ul className="list">{now.log.map((l, i) => <li key={i}><Go t={l}><Face t={l} /></Go><span className="x"><Go t={l}><b>{l.name}</b></Go><br /><span className="s">{l.ours ? korean(day(l.at)) : monthOf(day(l.at))}에 {sel === '전체' ? `${l.region}을(를) ` : ''}점령했어요</span></span></li>)}</ul> : <p className="s">아직 이력이 없어요.</p>
            : now[tab].length ? <ol className="list rank">{now[tab].map((t, i) => <li key={i}><span className="n">{t.rank}</span><Go t={t}><Face t={t} /></Go><span className="x"><Go t={t}><b>{t.name}</b></Go> <Badge n={t.tier} /> <span className="s">{who(t)}</span>{'holds' in t && Boolean(t.holds) && <> <span className="tag">점령 중</span></>}<span className="bar"><i style={{ width: `${t.score / now[tab][0].score * 100}%`, background: paint(t) }} /></span></span><b>{t.score}점</b></li>)}</ol> : <p className="s">{tab === 'month' ? '이번 달에 쌓은 점수가 아직 없어요.' : '아직 점수를 얻은 회원이 없어요.'}</p>}
          {tab === 'month' && <p className="s">매달 1일에 새로 세고, 점령에는 영향을 주지 않아요.</p>}
          {now.towns.length > 0 && <section className="stack"><h2>{sel === '전체' ? '지역별 주인' : `${sido} 동네별 주인`}</h2><div className="tiles towns">{now.towns.map(t => <button key={t.region} type="button" onClick={() => { setSel(t.region); scrollTo(0, 0) }}><Face t={t.owner} /><b>{t.region.split(' ')[1] ?? t.region}</b><span className="s">{t.owner.name}</span></button>)}</div></section>}</>}
        <details className="card"><summary>점수는 이렇게 쌓여요</summary><ul><li><b>다녀온 곳 10점:</b> 피드 글에 장소를 넣거나, 장소 200m 안에서 방문 인증을 해요. 같은 장소는 한 번만 세고, 글과 방문 인증은 각각 하루 5개까지예요.</li><li><b>받은 좋아요 1점:</b> 장소를 적은 공개 글이 받은 좋아요예요. 글 하나에 30점까지예요.</li><li>연결한 회원은 둘이 한 팀, 아니면 혼자 겨뤄요.</li><li>주인보다 점수가 <b>더 높아야</b> 바뀌어요. 같으면 그대로예요.</li><li>좋아요를 취소하거나 글을 지우면 점수도 빠져요.</li></ul></details>
        <p className="s">순위에 이름을 숨기려면 <Link href="/settings#rank">마이</Link>에서 바꿀 수 있어요. 지도 경계는 통계청 2018년 자료를 요즘 구역에 맞춘 것이라 실제와 조금 다를 수 있어요. 울릉도와 독도는 경북에 들어가요.</p>
      </> : !mine ? <p className="s">불러오는 중이에요…</p> : <>
        <p className="s">{linked ? '둘이 한 팀으로 참여하고 있어요.' : '혼자 참여하고 있어요. 상대방과 연결하면 둘의 점수를 합쳐요.'}</p>
        <div className="two">{[['누적 점수', `${mine.visits * 10 + mine.likes}점`], ['다녀온 곳', `${mine.visits}곳`], ['받은 좋아요', `${mine.likes}점`], ['점령 횟수', `${mine.times}번`]].map(([a, b]) => <div className="card" style={{ gap: 2 }} key={a}><span className="s">{a}</span><b className="big">{b}</b></div>)}</div>
        <section className="card"><h2>지금 점령한 곳</h2>{mine.owned.length ? <ul className="list">{mine.owned.map(o => <li key={o.region}><span className="x"><b>{o.region}</b><br /><span className="s">{korean(day(o.since))}부터</span></span><button type="button" onClick={() => { setView('map'); setSel(o.region) }}>보기</button></li>)}</ul> : <p className="s">아직 점령한 곳이 없어요. 다녀온 곳을 피드에 올려보세요.</p>}</section>
        {mine.recent.length > 0 && <section className="card"><h2>점수를 얻은 곳</h2><ul className="list">{mine.recent.map((v, i) => <li key={i}><span className="x"><b>{v.name}</b><br /><span className="s">{[v.area.split(', ').at(-1), korean(v.day)].filter(Boolean).join(' · ')}</span></span><b>+10</b></li>)}</ul></section>}</>}
    </Urls>
  )
}
