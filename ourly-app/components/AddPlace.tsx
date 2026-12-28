'use client'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { registerPlace, type Registered } from '@/app/map/actions'
import { CATEGORIES } from '@/lib/place'
import { createClient } from '@/lib/supabase/client'

type Props = { at: { lat: number; lng: number } | null; center: () => { lat: number; lng: number } | null; onClose: () => void; onDone: (id: string) => void; onUse: (id: string) => void }
export function AddPlace({ at: spot, center, onClose, onDone, onUse }: Props) {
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
      <label>주소<input value={f.address} onChange={e => { typed.current = !!e.target.value; put('address')(e) }} maxLength={120} placeholder={asking ? '주소를 찾는 중이에요…' : '핀을 맞추면 자동으로 채워져요'} /></label>
      <p className="s">가까운 가게를 기준으로 채워요. 번지가 다르면 고쳐주세요.</p>
      {f.category === '팝업' && <div className="two"><label>시작하는 날<input type="date" value={f.starts} onChange={put('starts')} /></label><label>끝나는 날<input type="date" value={f.ends} onChange={put('ends')} required /></label></div>}
      <label>지도 링크 (선택)<input value={f.link} onChange={put('link')} inputMode="url" autoCapitalize="none" spellCheck={false} maxLength={600} placeholder="네이버 지도나 카카오맵 링크" /></label>
      {r.error && !r.similar?.length && <p className="err" role="alert">{r.error}</p>}
      {!!r.similar?.length && <div className="note stack" role="alert"><b>{same ? '이미 등록된 장소예요' : '혹시 이 장소인가요?'}</b>
        {r.similar.map(s => <div className="row sp" key={s.id} style={{ flexWrap: 'nowrap' }}><span>{s.name}<br /><span style={{ fontSize: 14 }}>{s.category} · {s.meters < 1000 ? `${s.meters}m` : `${(s.meters / 1000).toFixed(1)}km`} 거리</span></span><button type="button" className="go" disabled={busy} onClick={() => onUse(s.id)} style={{ flex: 'none' }}>이 장소예요</button></div>)}
        {!same && <button type="button" disabled={busy} onClick={() => send(true)}>다른 장소예요, 새로 등록</button>}</div>}
      <div className="row"><button className="go" disabled={busy}>{busy ? '잠시만요…' : '지도에 추가'}</button><button type="button" onClick={onClose}>취소</button></div>
    </form>
  )
}
