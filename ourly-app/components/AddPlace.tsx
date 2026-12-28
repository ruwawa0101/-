'use client'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { registerPlace, type Registered } from '@/app/map/actions'
import { ago } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { CATEGORIES } from '@/lib/place'
import { createClient } from '@/lib/supabase/client'

type Found = { address: string; lat: number; lng: number; exact: boolean }
type Asked = { id: string; name: string; address: string; status: 'wait' | 'done' | 'no'; answer: string; created_at: string }
type Props = { onMove: (lat: number, lng: number) => void; at: { lat: number; lng: number } | null; center: () => { lat: number; lng: number } | null; onClose: () => void; onDone: (id: string) => void; onUse: (id: string) => void }
export function AddPlace({ onMove, at: spot, center, onClose, onDone, onUse }: Props) {
  const [f, set] = useState({ name: '', category: '카페', link: '', starts: '', ends: '', address: '' }), [r, setR] = useState<Registered>({}), [busy, start] = useTransition()
  const db = useMemo(() => createClient(), []), typed = useRef(false), [asking, setAsking] = useState(false)
  // 핀을 옮길 때마다 주소를 다시 찾는다. 직접 고친 주소는 건드리지 않는다.
  useEffect(() => {
    if (!spot || typed.current) return
    let gone = false
    setAsking(true)
    const t = setTimeout(async () => {
      const { data } = await db.rpc('address_at', { lat: spot.lat, lng: spot.lng })
      if (!gone) { setAsking(false); if (!typed.current) set(v => ({ ...v, address: (data as string | null) ?? '' })) }
    }, 350)
    return () => { gone = true; clearTimeout(t) }
  }, [spot, db])
  // 주소를 직접 적으면 그 자리로 핀을 옮긴다.
  const [want, setWant] = useState(''), [hits, setHits] = useState<Found[] | null>(null)
  const go = (h: Found) => { typed.current = true; set(v => ({ ...v, address: h.address })); setWant(''); setHits(null); onMove(h.lat, h.lng) }
  useEffect(() => {
    if (want.trim().length < 3) { setHits(null); return }
    let gone = false
    const t = setTimeout(async () => {
      const { data } = await db.rpc('find_address', { q: want.trim() })
      if (gone) return
      const list = (data ?? []) as Found[]
      if (list.length === 1 && list[0].exact) { go(list[0]); return }
      // 같은 번호가 없으면 같은 길에서 가장 가까운 번호로 핀을 옮긴다. 적은 주소는 그대로 둔다.
      if (list.length && !list[0].exact && /\d$/.test(want.trim())) onMove(list[0].lat, list[0].lng)
      setHits(list)
    }, 500)
    return () => { gone = true; clearTimeout(t) }
  }, [want, db]) // eslint-disable-line react-hooks/exhaustive-deps
  // 핀을 맞추기 어려우면 운영자에게 요청한다.
  const [mine, setMine] = useState<Asked[]>([]), [sent, setSent] = useState(''), [no, setNo] = useState('')
  const loadMine = async () => { const { data } = await db.rpc('my_place_requests'); setMine((data ?? []) as Asked[]) }
  useEffect(() => { loadMine() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const request = () => start(async () => {
    setSent(''); setNo('')
    if (!f.name.trim() || f.address.trim().length < 5) { setNo('이름과 주소를 먼저 적어주세요.'); return }
    if (f.category === '팝업') { setNo('팝업은 기간이 있어서 직접 핀을 맞춰 추가해주세요.'); return }
    const { error } = await db.rpc('request_place', { name: f.name, category: f.category, address: f.address })
    if (error) setNo(errorText(error)); else { setSent('요청했어요. 승인되면 지도에 핀이 생기고 알림으로 알려드려요.'); await loadMine() }
  })
  const put = (k: keyof typeof f) => (e: { target: { value: string } }) => { set({ ...f, [k]: e.target.value }); setR({}) }
  const send = (different: boolean) => {
    const at = center()
    if (!at) { setR({ error: '지도를 더 확대해서 핀을 장소에 맞춰주세요.' }); return }
    start(async () => { const x = await registerPlace({ ...f, ...at, different }); setR(x); if (x.id) onDone(x.id) })
  }
  const same = r.similar?.[0]?.same_link
  return (
    <form className="card" onSubmit={e => { e.preventDefault(); send(false) }}>
      <h2>장소 추가</h2>
      <p className="s">지도를 움직여 가운데 핀을 장소에 맞춰주세요. 처음에는 우리만 볼 수 있어요.</p>
      <label>이름<input value={f.name} onChange={put('name')} required maxLength={40} placeholder="예: 골목 끝 카페" /></label>
      <label>종류<select value={f.category} onChange={put('category')}>{CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></label>
      <label>주소<input value={f.address} onChange={e => { typed.current = !!e.target.value; put('address')(e); setWant(e.target.value) }} maxLength={120} placeholder={asking ? '주소를 찾는 중이에요…' : '도로명 주소를 적거나 핀을 맞추세요'} /></label>
      {hits && (hits.length ? <div className="stack note" style={{ gap: 8 }}>{hits[0].exact || !/\d$/.test(want.trim()) ? <><b>어느 곳인가요?</b>{hits.map(h => <button key={h.address} type="button" onClick={() => go(h)}>{h.address}</button>)}</>
        : <><b>이 번호는 자료에 없어서 가까운 곳으로 핀을 옮겼어요</b><p>적은 주소는 그대로 저장돼요. 지도를 움직여 핀을 정확한 자리에 맞춰주세요. 다른 번호 근처가 더 가까우면 눌러보세요.</p>{hits.map(h => <button key={h.address} type="button" onClick={() => onMove(h.lat, h.lng)}>{h.address} 근처</button>)}</>}</div> : <p className="s" role="status">이 주소는 찾지 못했어요. 도로명 주소(예: 성동구 연무장길 12)로 적거나, 지도를 움직여 핀을 맞춰주세요.</p>)}
      <p className="s">핀을 움직이면 가까운 가게 주소로 채워지고, 주소를 적으면 핀이 그 자리로 가요.</p>
      {f.category === '팝업' && <div className="two"><label>시작하는 날<input type="date" value={f.starts} onChange={put('starts')} /></label><label>끝나는 날<input type="date" value={f.ends} onChange={put('ends')} required /></label></div>}
      <label>지도 링크 (선택)<input value={f.link} onChange={put('link')} inputMode="url" autoCapitalize="none" spellCheck={false} maxLength={600} placeholder="네이버 지도나 카카오맵 링크" /></label>
      {r.error && !r.similar?.length && <p className="err" role="alert">{r.error}</p>}
      {!!r.similar?.length && <div className="note stack" role="alert"><b>{same ? '이미 등록된 장소예요' : '혹시 이 장소인가요?'}</b>
        {r.similar.map(s => <div className="row sp" key={s.id} style={{ flexWrap: 'nowrap' }}><span>{s.name}<br /><span style={{ fontSize: 14 }}>{s.category} · {s.meters < 1000 ? `${s.meters}m` : `${(s.meters / 1000).toFixed(1)}km`} 거리</span></span><button type="button" className="go" disabled={busy} onClick={() => onUse(s.id)} style={{ flex: 'none' }}>이 장소예요</button></div>)}
        {!same && <button type="button" disabled={busy} onClick={() => send(true)}>다른 장소예요, 새로 등록</button>}</div>}
      <div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : '지도에 추가'}</button><button type="button" onClick={onClose}>취소</button></div>
      <details open={!!sent || !!no || undefined}><summary>핀을 못 맞추겠어요</summary><div className="stack" style={{ marginTop: 10 }}><p className="s">위에 이름, 종류, 주소를 적고 요청하면 운영자가 주소에 맞게 핀을 찍어드려요. 운영자는 적은 이름과 주소를 볼 수 있어요.</p>
        {no && <p className="err" role="alert">{no}</p>}{sent && <p role="status"><b>{sent}</b></p>}<button type="button" disabled={busy} onClick={request}>운영자에게 요청하기</button></div></details>
      {mine.length > 0 && <div className="stack" style={{ gap: 8 }}><b>내가 요청한 장소</b>{mine.map(m => <div key={m.id} className="row sp" style={{ flexWrap: 'nowrap' }}><p>{m.name} <span className="tag">{{ wait: '기다리는 중', done: '추가됨', no: '추가 못 함' }[m.status]}</span><br /><span className="s">{m.answer || `${m.address} · ${ago(m.created_at)}`}</span></p>{m.status === 'wait' && <button type="button" style={{ flex: 'none' }} onClick={() => start(async () => { await db.rpc('cancel_place_request', { request: m.id }); await loadMine() })}>취소</button>}</div>)}</div>}
    </form>
  )
}
