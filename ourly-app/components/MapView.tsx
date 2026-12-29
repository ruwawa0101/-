'use client'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { deletePlace, publish, report, setKind as changeKind, setSaved, setVisit } from '@/app/map/actions'
import type { State } from '@/app/actions'
import { distance, meters } from '@/lib/course'
import { PRICES, type Facts } from '@/lib/facts'
import { homeOk } from '@/lib/home'
import { errorText } from '@/lib/errors'
import { here } from '@/lib/here'
import { loadNaver, watchDenied, NAVER_KEY, type Maps, type Marker, type NaverMap } from '@/lib/naver'
import { cluster, NO_FILTER, openLinks, sift, type Category, type Filter, type Place, type Stars } from '@/lib/place'
import { createClient } from '@/lib/supabase/client'
import { AddPlace } from './AddPlace'
import { FactBox } from './FactBox'
import { PlacePhotos } from './PlacePhotos'
import { BucketCard, type Us } from './BucketCard'
import { useKinds } from './Kinds'
import { PostNotes } from './PostNotes'
import { ReviewBox } from './ReviewBox'

const pinHtml = (p: Place, on: boolean, c: string) => {
  const badge = p.visited_on ? '<circle cx="25" cy="7" r="7" fill="#fff"/><path d="M21.500 7l2.500 2.500 4.500-5" fill="none" stroke="#2f7a4b" stroke-width="2.500" stroke-linecap="round"/>' : p.saved ? '<circle cx="25" cy="7" r="7" fill="#fff"/><path d="M25 11c-3.500-2.500-4.500-4-4-5.500.6-1.700 3-1.900 4 0 1-1.900 3.400-1.700 4 0 .5 1.500-.5 3-4 5.500z" fill="#cf3d68"/>' : ''
  return `<div class="mk ${on ? 'on' : ''}"><svg viewBox="0 0 32 40" aria-hidden="true"><path d="M16 39C10 32 2 26 2 16a14 14 0 0 1 28 0c0 10-8 16-14 23Z" fill="${c}" stroke="#fff" stroke-width="2.500"/><circle cx="16" cy="16" r="5" fill="#fff"/>${badge}</svg></div>`
}
const status = (p: Place) => [p.closed && '문 닫음', p.checked ? '방문 인증' : p.visited_on ? '다녀온 곳' : p.saved && '저장한 곳', p.is_public ? '' : '우리만 보기'].filter(Boolean).join(' · ')

type Spot = { address: string; lat: number; lng: number; exact: boolean }
const NO_PLACE = '위치를 확인하지 못했어요. 브라우저의 위치 권한을 확인해주세요.'

export function MapView({ us, linked, rep, located, today, first = null, kindAt = '', addAt = false, findAt = false, word = '' }: { us: Us; linked: boolean; rep: boolean; located: boolean; today: string; first?: Place | null; kindAt?: Category | ''; addAt?: boolean; findAt?: boolean; word?: string }) {
  const router = useRouter(), { shown: kinds, of } = useKinds()
  const db = useMemo(() => createClient(), [])
  const box = useRef<HTMLDivElement>(null), map = useRef<NaverMap | null>(null), maps = useRef<Maps | null>(null)
  const marks = useRef<Marker[]>([]), meMark = useRef<Marker | null>(null), ask = useRef(0)
  const [ready, setReady] = useState<'wait' | 'ok' | 'fail'>(NAVER_KEY ? 'wait' : 'fail')
  const [shown, setShown] = useState<Place[]>([]), [ours, setOurs] = useState<Place[]>([]), [found, setFound] = useState<Place[] | null>(null)
  const [q, setQ] = useState(word), [kind, setKind] = useState<Category | ''>(kindAt), [view, setView] = useState<'map' | 'ours'>(NAVER_KEY ? 'map' : 'ours')
  const [pick, setPick] = useState<Place | null>(first), [adding, setAdding] = useState(false), [say, setSay] = useState<State>({})
  const [at, setAt] = useState<{ lat: number; lng: number } | null>(null) // 지도 가운데. 장소를 추가할 때 주소를 찾는 데 쓴다.
  const [spots, setSpots] = useState<Spot[]>([]), [addr, setAddr] = useState('') // 주소로 찾은 자리와, 지금 보고 있는 주소
  const [every, setEvery] = useState(false)
  const [f, setF] = useState<Filter>(NO_FILTER), [opened, setOpened] = useState(false), [stars, setStars] = useState<Stars>({}), [facts, setFacts] = useState<Record<string, Facts>>({}), asked = useRef(new Set<string>())
  const set = (x: Partial<Filter>) => setF(o => ({ ...o, ...x })), many = Object.keys(NO_FILTER).filter(k => f[k as keyof Filter] !== NO_FILTER[k as keyof Filter]).length
  const [busy, start] = useTransition()

  const loadShown = useCallback(async () => {
    const b = map.current?.getBounds()
    if (!b) return
    const n = ++ask.current, sw = b.getSW(), ne = b.getNE()
    const { data, error } = await db.rpc('places_in', { south: sw.lat(), west: sw.lng(), north: ne.lat(), east: ne.lng(), kind, ...(every && { every }) })
    if (n !== ask.current) return // 늦게 온 답은 버린다
    if (error) setSay({ error: errorText(error) }); else setShown(data as Place[])
  }, [db, kind, every])
  const loadOurs = useCallback(async () => {
    const { data, error } = await db.rpc('our_places')
    if (error) setSay({ error: errorText(error) }); else setOurs(data as Place[])
  }, [db])
  const reload = useCallback(async () => { await Promise.all([loadShown(), loadOurs()]) }, [loadShown, loadOurs])
  const latest = useRef(loadShown)
  useEffect(() => { latest.current = loadShown; loadShown() }, [loadShown])
  useEffect(() => { loadOurs() }, [loadOurs])

  useEffect(() => {
    if (!NAVER_KEY) return
    let gone = false
    const stop = watchDenied(() => { if (!gone) { setReady('fail'); setView('ours') } })
    loadNaver().then(m => {
      if (gone || !box.current) return
      maps.current = m
      const v = map.current = new m.Map(box.current, { center: first ? new m.LatLng(first.lat, first.lng) : new m.LatLng(37.5446, 127.0496), zoom: first ? 16 : 15, minZoom: 7, mapDataControl: true, scaleControl: false })
      const moved = () => { const c = v.getCenter(); setAt({ lat: c.lat(), lng: c.lng() }); latest.current() }
      m.Event.addListener(v, 'idle', moved)
      setReady('ok'); moved()
    }).catch(() => { if (!gone) { setReady('fail'); setView('ours') } })
    return () => { gone = true; stop(); map.current?.destroy(); map.current = null }
  }, [])

  // 아래 '작성'에서 넘어오면 장소 추가를 연다. 주소를 되돌려 다시 눌러도 열리게 한다.
  useEffect(() => { if (addAt && ready === 'ok') { setAdding(true); setPick(null); setQ(''); router.replace('/map', { scroll: false }) } }, [addAt, ready, router])

  const loadFacts = useCallback((ids: string[]) => db.rpc('facts_of', { ids }).then(({ data }) => { if (data) setFacts(s => { const n = { ...s }; ids.forEach(id => delete n[id]); return { ...n, ...data as Record<string, Facts> } }) }), [db])
  // 보이는 곳의 별점과 특징은 한 번씩만 물어본다.
  useEffect(() => {
    const ids = [...shown, ...ours, ...found ?? []].filter(p => !asked.current.has(p.id)).map(p => p.id).slice(0, 1000)
    if (!ids.length) return
    ids.forEach(id => asked.current.add(id)); loadFacts(ids)
    db.rpc('place_stars', { ids }).then(({ data, error }) => { if (error) ids.forEach(id => asked.current.delete(id)); else setStars(s => ({ ...s, ...data as Stars })) })
  }, [db, shown, ours, found, loadFacts])
  const seen = useMemo(() => sift(shown, f, stars, f.km ? at : null, meters, facts), [shown, f, stars, at, facts])

  // 검색: 잠깐 멈췄을 때만 찾는다.
  useEffect(() => {
    const word = q.trim()
    if (!word) { setFound(null); setSpots([]); return }
    let gone = false
    const t = setTimeout(async () => {
      const c = map.current?.getCenter()
      const [{ data, error }, near] = await Promise.all([db.rpc('search_places', { q: word, ...(c ? { near_lat: c.lat(), near_lng: c.lng() } : {}) }), /(로|길|동|읍|면|리)( |\d|$)/.test(word) ? db.rpc('find_address', { q: word }) : { data: [] }])
      if (!gone) { if (error) setSay({ error: errorText(error) }); setFound((data ?? []) as Place[]); setSpots(((near.data ?? []) as Spot[]).slice(0, 3)) }
    }, 300)
    return () => { gone = true; clearTimeout(t) }
  }, [q, db])

  // 장소를 추가할 때는 핀을 정확히 맞출 수 있게 확대한다.
  useEffect(() => { const v = map.current; if (adding && ready === 'ok' && v && v.getZoom() < 17) v.setZoom(17) }, [adding, ready])

  // 핀 그리기
  useEffect(() => {
    const m = maps.current, v = map.current
    if (ready !== 'ok' || !m || !v) return
    marks.current.forEach(x => x.setMap(null)); marks.current = []
    if (adding) return
    const all = pick && !seen.some(p => p.id === pick.id) ? [...seen, pick] : seen, proj = v.getProjection()
    const dots = all.map(p => ({ ...proj.fromCoordToOffset(new m.LatLng(p.lat, p.lng)), item: p, alone: p.id === pick?.id || v.getZoom() >= 18 }))
    marks.current = cluster(dots).map(g => {
      const one = g.items.length === 1 ? g.items[0] : null, pos = one ? new m.LatLng(one.lat, one.lng) : proj.fromOffsetToCoord(new m.Point(g.x, g.y))
      const mark = new m.Marker({ map: v, position: pos, title: one ? one.name : `장소 ${g.items.length}곳`, zIndex: one?.id === pick?.id ? 100 : one?.saved ? 50 : 1,
        icon: one ? { content: pinHtml(one, one.id === pick?.id, of(one.category).color), anchor: new m.Point(16, 40) } : { content: `<div class="cl">${g.items.length}</div>`, anchor: new m.Point(19, 19) } })
      m.Event.addListener(mark, 'click', () => { if (one) { setPick(one); setSay({}); setAddr('') } else v.morph(pos, v.getZoom() + 2) })
      return mark
    })
  }, [seen, pick, ready, adding, of])

  const move = (s: Spot) => { setPick(null); setSay({}); setQ(''); setAddr(s.address); if (map.current && maps.current) { map.current.morph(new maps.current.LatLng(s.lat, s.lng), 18); box.current?.scrollIntoView({ block: 'nearest' }) } }
  const go = (p: Place) => {
    setPick(p); setSay({}); setQ(''); setAddr('')
    if (map.current && maps.current) { map.current.morph(new maps.current.LatLng(p.lat, p.lng), Math.max(16, map.current.getZoom())); box.current?.scrollIntoView({ block: 'nearest' }) }
  }
  const act = (f: () => Promise<State>, change?: (p: Place) => Place) => start(async () => {
    const r = await f()
    setSay(r)
    if (!r.error) { if (change) setPick(p => p && change(p)); await reload(); router.refresh() }
  })
  const [geo, setGeo] = useState(located), [wantGeo, setWantGeo] = useState(false)
  const allow = async () => { const { error } = await db.rpc('set_consent', { kind: 'location', on_: true }); if (error) setSay({ error: errorText(error) }); else { setGeo(true); setWantGeo(false); setSay({ ok: '동의했어요. 이제 버튼을 다시 눌러주세요.' }) } }
  const locate = async () => {
    if (!geo) { setWantGeo(true); return }
    const c = await here(), m = maps.current, v = map.current
    if (!c) { setSay({ error: NO_PLACE }); return }
    if (!m || !v) return
    const at = new m.LatLng(c.latitude, c.longitude)
    meMark.current?.setMap(null)
    meMark.current = new m.Marker({ map: v, position: at, clickable: false, icon: { content: '<div class="me"></div>', anchor: new m.Point(13, 13) } })
    v.morph(at, 16)
  }
  // 위치는 거리를 확인할 때만 보내고 저장하지 않는다.
  const checkIn = async (p: Place): Promise<State> => {
    if (!geo) { setWantGeo(true); return { error: '위치정보 이용에 먼저 동의해주세요. 위에 안내가 있어요.' } }
    const c = await here()
    if (!c) return { error: NO_PLACE }
    const { data, error } = await db.rpc('check_in', { place: p.id, lat: c.latitude, lng: c.longitude, accuracy: c.accuracy })
    if (error) return { error: errorText(error) }
    return data.ok ? { ok: '방문을 인증했어요! 이 동네 점령 점수에 들어갔어요.' } : { error: `장소에서 약 ${distance(data.meters)} 떨어져 있어요. 200m 안에서 다시 눌러주세요.` }
  }

  const list = sift((found ?? (view === 'map' ? shown : ours)).filter(p => !kind || p.category === kind), f, stars, at, meters, facts)
  const star = (p: Place) => stars[p.id] && <span className="star" aria-label={`별점 ${stars[p.id][0]}점, ${stars[p.id][1]}팀`}>★ {stars[p.id][0].toFixed(1)}</span>
  return (
    <>
      <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="장소 이름이나 주소로 찾기" aria-label="장소와 주소 검색" maxLength={60} autoFocus={findAt} />
      <div className="chips" role="group" aria-label="종류">{['', ...kinds.map(k => k.key)].map(c => <button key={c} type="button" aria-pressed={kind === c} onClick={() => setKind(c)}>{c ? of(c).label : '전체'}</button>)}</div>
      {!adding && <div className="row"><button type="button" aria-expanded={opened} onClick={() => setOpened(!opened)}>골라보기{many > 0 && ` ${many}`} {opened ? '▲' : '▼'}</button>{many > 0 && <button type="button" className="link" onClick={() => setF(NO_FILTER)}>모두 지우기</button>}</div>}
      {!adding && opened && <section className="card fil" aria-label="골라보기">
        <label>방문<select value={f.been} onChange={e => set({ been: e.target.value as Filter['been'] })}><option value="">전체</option><option value="no">안 가본 곳</option><option value="yes">가본 곳</option><option value="saved">저장한 곳</option></select></label>
        <label>별점<select value={f.star} onChange={e => set({ star: +e.target.value as Filter['star'] })}><option value={0}>전체</option><option value={3}>3점 이상</option><option value={4}>4점 이상</option><option value={4.5}>4.5점 이상</option></select></label>
        <label>거리<select value={f.km} disabled={ready !== 'ok'} onChange={e => set({ km: +e.target.value as Filter['km'] })}><option value={0}>전체</option><option value={1}>1km 안</option><option value={3}>3km 안</option><option value={10}>10km 안</option></select></label>
        <label>순서<select value={f.sort} onChange={e => set({ sort: e.target.value as Filter['sort'] })}><option value="">기본</option><option value="near" disabled={ready !== 'ok'}>가까운 순</option><option value="star">별점 높은 순</option></select></label>
        <label>실내·야외<select value={f.room} onChange={e => set({ room: e.target.value as Filter['room'] })}><option value="">전체</option><option value="in">실내</option><option value="out">야외</option></select></label>
        <label>가격 (2인)<select value={f.price} onChange={e => set({ price: +e.target.value })}><option value={0}>전체</option>{[1, 2, 3].map(n => <option key={n} value={n}>{PRICES[n]}</option>)}</select></label>
        <label className="check"><input type="checkbox" checked={f.park} onChange={e => set({ park: e.target.checked })} />주차 돼요</label>
        <label className="check"><input type="checkbox" checked={f.pet} onChange={e => set({ pet: e.target.checked })} />반려견 돼요</label>
        <p className="s" style={{ gridColumn: '1 / -1' }}>거리는 지도 가운데에서 재요. 별점은 공개 후기가, 특징은 회원이 알려준 곳에만 있어요.</p></section>}
      <div className="map" hidden={!NAVER_KEY && !!found} style={found ? { position: 'absolute', visibility: 'hidden', width: box.current?.offsetWidth } : undefined}>
        <div className="c" ref={box} />
        {ready === 'ok' && <button type="button" className="loc" onClick={locate} aria-label="내 위치 보기"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2.500V6M12 18v3.500M2.500 12H6M18 12h3.500" /></svg></button>}
        {ready !== 'ok' && <div className="msg"><p>{ready === 'wait' ? '지도를 불러오는 중이에요…' : '지도를 불러오지 못했어요.'}</p>{ready === 'fail' && <p className="s">{NAVER_KEY ? '네이버 클라우드에 이 주소가 등록됐는지 확인해주세요.' : '네이버 지도 키를 아직 넣지 않았어요.'} 검색과 우리 장소는 쓸 수 있어요.</p>}</div>}
        {adding && <svg className="aim" width="40" height="50" viewBox="0 0 32 40" aria-hidden="true"><path d="M16 39C10 32 2 26 2 16a14 14 0 0 1 28 0c0 10-8 16-14 23Z" fill="#cf3d68" stroke="#fff" strokeWidth="2.500" /><circle cx="16" cy="16" r="5" fill="#fff" /></svg>}
      </div>
      {wantGeo && <div className="note stack" role="alert" ref={e => e?.scrollIntoView({ block: 'center' })}><p><b>위치정보 이용에 동의할까요?</b><br />내 위치 보기와 방문 인증 거리 확인에만 쓰고, 좌표는 저장하지 않아요. <a href="/legal/location" target="_blank" rel="noopener">자세히 보기</a></p><div className="row"><button type="button" className="go" onClick={allow}>동의하기</button><button type="button" onClick={() => setWantGeo(false)}>안 할래요</button></div></div>}
      {say.error && <p className="err" role="alert">{say.error}</p>}
      {say.ok && <p className="s" role="status">{say.ok}</p>}
      {adding ? <AddPlace onMove={(lat, lng) => { const m = maps.current, v = map.current; if (m && v) { v.setCenter(new m.LatLng(lat, lng)); if (v.getZoom() < 18) v.setZoom(18); box.current?.scrollIntoView({ block: 'nearest' }) } }} at={at} center={() => { const v = map.current; return v && v.getZoom() >= 16 ? { lat: v.getCenter().lat(), lng: v.getCenter().lng() } : null }} onClose={() => setAdding(false)}
        onDone={async id => { setAdding(false); setSay({ ok: '우리 지도에 추가했어요.' }); await reload(); const { data } = await db.rpc('our_places'); setPick((data as Place[] | null)?.find(p => p.id === id) ?? null) }}
        onUse={id => act(() => setSaved(id, true).then(r => { if (!r.error) setAdding(false); return r }))} />
        : pick && <><PlaceCard key={pick.id} facts={facts[pick.id]} reFacts={() => loadFacts([pick.id])} place={pick} linked={linked} today={today} busy={busy} near={shown} act={act} checkIn={checkIn} close={() => setPick(null)} remove={() => start(async () => { const r = await deletePlace(pick.id); if (r.error) { setSay(r); return } setPick(null); setSay(r); await reload(); router.refresh() })} />
          <BucketCard key={`b${pick.id}`} place={pick.id} us={us} today={today} onSaved={day => { setPick(p => p && { ...p, saved: true, visited_on: p.visited_on ?? (day || null) }); reload(); router.refresh() }} />
          <ReviewBox key={`r${pick.id}${pick.is_public}`} place={pick} rep={rep} linked={linked} today={today} onSaved={day => { setPick(p => p && { ...p, visited_on: p.visited_on ?? day }); reload(); router.refresh() }} /><PostNotes key={`p${pick.id}`} place={pick.id} title="피드에서 온 후기" /></>}
      {!adding && !pick && !found && addr && <><div className="row sp"><p><span className="s">찾은 주소</span><br /><b>{addr}</b></p><button type="button" onClick={() => setAddr('')}>닫기</button></div><PostNotes key={addr} q={addr} title="이 주소의 피드 후기" /></>}
      {!adding && <section className="card">
        <div className="row sp">{found ? <h2>검색 결과</h2> : <div className="row"><button type="button" aria-pressed={view === 'map'} onClick={() => setView('map')} disabled={ready !== 'ok'}>지도에 보이는 곳</button><button type="button" aria-pressed={view === 'ours'} onClick={() => setView('ours')}>{linked ? '우리 장소' : '내 장소'}</button></div>}
          <button type="button" className="go" disabled={ready !== 'ok'} onClick={() => { setAdding(true); setPick(null); setSay({}); setQ('') }}>장소 추가</button></div>
        {!found && view === 'map' && <label className="check"><input type="checkbox" checked={every} onChange={e => setEvery(e.target.checked)} />주변 가게도 보기</label>}
        {found && spots.length > 0 && <div className="stack note" style={{ gap: 8 }}><b>{spots[0].exact ? '이 주소로 볼까요?' : '비슷한 주소예요'}</b>{spots.map(s => <button key={s.address} type="button" onClick={() => move(s)}>{s.address}</button>)}</div>}
        {list.length ? <ul className="places">{list.slice(0, 60).map(p => <li key={p.id}><button type="button" onClick={() => go(p)}><span className="dot" style={{ background: of(p.category).color }} /><span><b>{p.name}</b> {star(p)}<br /><span className="s">{[f.sort === 'near' && at && distance(meters(at, p)), of(p.category).label, p.address, status(p)].filter(Boolean).join(' · ')}</span></span></button></li>)}</ul>
          : <p className="s">{many ? '고른 조건에 맞는 곳이 없어요. 조건을 줄이거나 지도를 옮겨보세요.' : found ? '찾는 장소가 없어요. 지도에서 직접 추가할 수 있어요.' : view === 'ours' ? '아직 저장한 장소가 없어요.' : every ? '이 주변에는 아직 장소가 없어요.' : '이 주변에는 아직 등록된 곳이 없어요. 가고 싶은 곳을 검색해 저장하거나 직접 추가해보세요.'}</p>}
        {!found && view === 'map' && every && list.length >= 200 && <p className="s">장소가 많아서 일부만 보여요. 지도를 확대해주세요.</p>}
      </section>}
      {!adding && found && q.trim().length > 1 && <PostNotes q={q.trim()} title="피드에서 온 후기" />}
    </>
  )
}

type CardProps = { facts?: Facts; reFacts: () => void; place: Place; linked: boolean; today: string; busy: boolean; near: Place[]; act: (f: () => Promise<State>, change?: (p: Place) => Place) => void; checkIn: (p: Place) => Promise<State>; close: () => void; remove: () => void }
function PlaceCard({ facts, reFacts, place: p, linked, today, busy, near, act, checkIn, close, remove }: CardProps) {
  const links = openLinks(p), [date, setDate] = useState(p.visited_on ?? today), [more, setMore] = useState(false), [until, setUntil] = useState(''), [same, setSame] = useState('')
  const { shown: kinds, of } = useKinds(), [canKind, setCanKind] = useState(false), [kinding, setKinding] = useState(false)
  useEffect(() => { createClient().rpc('can_set_kind', { place: p.id }).then(({ data }) => setCanKind(data === true)) }, [p.id])
  const [mine, setMine] = useState(false), [asking, ask] = useState(false)
  useEffect(() => { if (p.ours) createClient().rpc('can_delete_place', { place: p.id }).then(({ data }) => setMine(data === true)) }, [p.id, p.ours])
  const others = near.filter(x => x.id !== p.id && Math.abs(x.lat - p.lat) < .003 && Math.abs(x.lng - p.lng) < .004).slice(0, 20)
  return (
    <section className="card" aria-label={p.name}>
      <div className="row sp" style={{ flexWrap: 'nowrap', alignItems: 'start' }}><div><h2>{p.name}</h2><p className="s">{[of(p.category).label, p.address].filter(Boolean).join(' · ')}</p></div><button type="button" className="link" onClick={close}>닫기</button></div>
      {canKind && (kinding ? <div className="row" role="group" aria-label="종류 바꾸기">{kinds.map(k => <button key={k.key} type="button" aria-pressed={p.category === k.key} disabled={busy} onClick={() => { setKinding(false); if (k.key !== p.category) act(() => changeKind(p.id, k.key), x => ({ ...x, category: k.key })) }}>{k.label}</button>)}</div> : <button type="button" className="link" style={{ justifySelf: 'start' }} onClick={() => setKinding(true)}>카테고리 바꾸기</button>)}
      <div className="row">{status(p) && <span className="tag">{status(p)}</span>}{p.ends_on && <span className="tag">{p.ends_on.replaceAll('-', '.')}까지</span>}</div>
      <PlacePhotos place={p.id} name={p.name} />
      <FactBox place={p.id} all={facts} onSaved={reFacts} />
      <div className="two"><a className="btn" href={links.naver} target="_blank" rel="noopener noreferrer">네이버 지도</a><a className="btn" href={links.kakao} target="_blank" rel="noopener noreferrer">카카오맵</a></div>
      <button type="button" className={p.saved ? '' : 'go'} disabled={busy} onClick={() => act(() => setSaved(p.id, !p.saved), x => ({ ...x, saved: !p.saved }))}>{p.saved ? '저장 취소' : '저장하기'}</button>
      <div className="two"><Link className="btn" href={`/courses?add=${p.id}`}>데이트 코스에 담기</Link>{p.closed ? null : <Link className="btn" href={`/calendar?place=${p.id}`}>일정 잡기</Link>}</div>
      <Link className="btn" href={`/feed?new=1&place=${p.id}`}>여기서 찍은 사진 올리기</Link>
      {!p.closed && (p.checked ? <p className="s">방문 인증을 마친 곳이에요.</p> : <div className="stack" style={{ gap: 4 }}><button type="button" disabled={busy} onClick={() => act(() => checkIn(p), x => ({ ...x, checked: true, visited_on: x.visited_on ?? today }))}>{busy ? '잠시만요…' : '현장에서 방문 인증'}</button><p className="s">장소 200m 안에서 인증돼요. 위치는 거리를 확인할 때만 쓰고 저장하지 않아요.</p></div>)}
      <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'end' }}><label style={{ flex: 1 }}>다녀온 날<input type="date" value={date} max={today} onChange={e => setDate(e.target.value)} /></label><button type="button" disabled={busy || !date} onClick={() => act(() => setVisit(p.id, date), x => ({ ...x, visited_on: date }))}>{p.visited_on ? '바꾸기' : '다녀왔어요'}</button></div>
      {p.visited_on && <button type="button" className="link" disabled={busy} onClick={() => act(() => setVisit(p.id, ''), x => ({ ...x, visited_on: null }))}>내 방문일 지우기</button>}
      {p.ours && linked && <button type="button" disabled={busy} onClick={() => { if (p.is_public || homeOk([p])) act(() => publish(p.id, !p.is_public)) }}>{p.is_public ? '공개 내리기' : '모두에게 공개하기'}</button>}
      {mine && (asking ? <div className="stack note"><p>이 장소를 지울까요? {linked ? '둘이' : '내가'} 남긴 방문일, 방문 인증, 후기, 버킷 기록과 코스에 담긴 것도 함께 사라져요. 되돌릴 수 없어요.</p><div className="row"><button type="button" className="go" disabled={busy} onClick={remove}>{busy ? '잠시만요…' : '지우기'}</button><button type="button" onClick={() => ask(false)}>취소</button></div></div> : <button type="button" className="link" onClick={() => ask(true)}>잘못 추가했어요, 장소 지우기</button>)}
      {p.is_public && <button type="button" className="link" aria-expanded={more} onClick={() => setMore(!more)}>정보가 다른가요?</button>}
      {more && <div className="stack"><div className="row"><button type="button" disabled={busy} onClick={() => act(() => report(p.id, 'closed'))}>문을 닫았어요</button><button type="button" disabled={busy} onClick={() => act(() => report(p.id, 'wrong'))}>이름이나 위치가 달라요</button></div>
        {p.ends_on && <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'end' }}><label style={{ flex: 1 }}>끝나는 날이 달라요<input type="date" value={until} min="2020-01-01" onChange={e => setUntil(e.target.value)} /></label><button type="button" disabled={busy || !until} onClick={() => act(async () => { const { error } = await createClient().rpc('report_dates', { place: p.id, ends: until }); return error ? { error: errorText(error) } : { ok: '알려주셔서 고마워요. 확인되면 날짜가 바뀌어요.' } })}>알리기</button></div>}
        {others.length > 0 && <div className="row" style={{ flexWrap: 'nowrap', alignItems: 'end' }}><label style={{ flex: 1 }}>같은 장소가 또 있어요<select value={same} onChange={e => setSame(e.target.value)}><option value="">골라주세요</option>{others.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label><button type="button" disabled={busy || !same} onClick={() => act(() => report(p.id, 'duplicate', same))}>알리기</button></div>}</div>}
    </section>
  )
}
