'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import { homeOk } from '@/lib/home'
import { publish, registerPlace, type Registered } from '@/app/map/actions'
import { createClient } from '@/lib/supabase/client'
import { useKinds } from './Kinds'

type Found = { address: string; lat: number; lng: number; exact: boolean }
/** 자료에 없는 곳을 이름과 주소로 넣는다. 우리 지도에 저장되고, 공개하기 전에는 우리만 본다. */
export function AddSpot({ name: first, linked, onUse, onClose }: { name: string; linked: boolean; onUse: (s: { id: string; name: string }) => void; onClose: () => void }) {
  const { shown, of } = useKinds(), kinds = shown.filter(k => !k.timed), db = useMemo(() => createClient(), [])
  const [name, setName] = useState(first), [kind, setKind] = useState(kinds.find(k => /영화|문화|놀거리/.test(k.label) && /cgv|메가박스|시네마|영화|극장/i.test(first))?.key ?? kinds[0]?.key ?? ''), [q, setQ] = useState(''), [hits, setHits] = useState<Found[] | null>(null), [at, setAt] = useState<Found | null>(null), [r, setR] = useState<Registered>({}), [busy, start] = useTransition(), [open, setOpen] = useState(false), [done, setDone] = useState<{ id: string; name: string; say: string } | null>(null)
  useEffect(() => {
    if (at || q.trim().length < 3) { setHits(null); return }
    let gone = false
    const t = setTimeout(async () => { const { data } = await db.rpc('find_address', { q: q.trim() }); if (!gone) setHits((data ?? []) as Found[]) }, 400)
    return () => { gone = true; clearTimeout(t) }
  }, [q, at, db])
  const near = !!hits?.length && !hits[0].exact && /\d$/.test(q.trim())
  const send = (different: boolean) => {
    if (!name.trim()) { setR({ error: '이름을 적어주세요.' }); return }
    if (!at) { setR({ error: '주소를 적고 아래에서 맞는 주소를 눌러주세요.' }); return }
    if (open && !homeOk([at])) return
    start(async () => { const x = await registerPlace({ name, category: kind, lat: at.lat, lng: at.lng, address: near2(q, at), link: '', starts: '', ends: '', different }); setR(x); if (!x.id) return
      const s = { id: x.id, name: name.trim() }
      if (open) { const p = await publish(x.id, true); if (p.error || !p.ok?.startsWith('모두')) { setDone({ ...s, say: p.error ? `장소는 넣었지만 공개하지 못했어요. ${p.error}` : '장소를 넣었어요. 대표자가 승인하면 공개돼요.' }); return } }
      onUse(s) })
  }
  if (done) return <div className="stack note spot" role="status"><p>{done.say}</p><button type="button" className="go" onClick={() => onUse(done)}>확인</button></div>
  return (
    <div className="stack note spot" role="group" aria-label="주소로 장소 넣기"><b>주소로 넣기</b>
      <label>이름<input value={name} maxLength={40} onChange={e => { setName(e.target.value); setR({}) }} placeholder="예: 인천 CGV" /></label>
      <label>주소<input value={q} maxLength={120} onChange={e => { setQ(e.target.value); setAt(null); setR({}) }} placeholder="예: 인천 남동구 예술로 198" /></label>
      {at ? <p role="status">✓ {at.exact ? at.address : `${at.address} 근처`}로 맞췄어요.</p> : hits && (hits.length ? <><p>{near ? '이 번호는 자료에 없어요. 가까운 곳을 골라주세요. 적은 주소는 그대로 저장돼요.' : '어느 곳인가요?'}</p>{hits.map(h => <button key={h.address} type="button" onClick={() => { setAt(h); if (!near) setQ(h.address) }}>{h.address}{near && ' 근처'}</button>)}</>
        : <p>이 주소는 찾지 못했어요. &lsquo;남동구 예술로 198&rsquo;처럼 구와 도로명, 번호를 적어보세요. 그래도 안 되면 <Link href="/map?add=1">지도에서 핀으로 추가</Link>할 수 있어요.</p>)}
      <label>종류<select value={kind} onChange={e => setKind(e.target.value)}>{kinds.map(k => <option key={k.key} value={k.key}>{k.label}</option>)}</select></label>
      {linked && <><fieldset className="who2"><legend>누가 볼 수 있나요?</legend>{([[false, '우리만'], [true, '모두에게']] as const).map(([k, n]) => <label key={n}><input type="radio" name="spot-open" checked={open === k} onChange={() => setOpen(k)} />{n}</label>)}</fieldset>{open && <p className="s">다른 회원의 지도에도 이 장소가 보이고, 공개 코스에 들어갈 수 있어요. 집이나 회사는 우리만으로 두세요.</p>}</>}
      {r.error && !r.similar?.length && <p className="err" role="alert">{r.error}</p>}
      {!!r.similar?.length && <><b>혹시 이 장소인가요?</b>{r.similar.map(s => <button key={s.id} type="button" disabled={busy} onClick={() => onUse({ id: s.id, name: s.name })}>{s.name} · {of(s.category).label}</button>)}<button type="button" className="go" disabled={busy} onClick={() => send(true)}>아니요, 새로 넣을게요</button></>}
      {!r.similar?.length && <div className="row"><button type="button" className="go" disabled={busy} onClick={() => send(false)}>{busy ? '잠시만요…' : '이 장소 넣기'}</button><button type="button" disabled={busy} onClick={onClose}>취소</button></div>}
      <p className="s">{linked ? '우리' : '내'} 지도에도 저장돼요.{open && linked ? ' 우리가 등록했다는 것은 보이지 않아요.' : ' 다른 회원에게는 보이지 않아요.'}</p>
    </div>
  )
}
/** 자료에 없는 번호면 적은 주소를, 있으면 자료의 표기를 저장한다. */
const near2 = (q: string, at: Found) => at.exact ? at.address : q.trim() || at.address
