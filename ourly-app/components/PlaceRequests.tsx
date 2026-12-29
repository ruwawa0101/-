'use client'
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import { ago } from '@/lib/dates'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'
import { useKinds } from './Kinds'
import { PinMap } from './PinMap'

type Ask = { id: string; who: string; name: string; category: string; address: string; created_at: string }
type At = { lat: number; lng: number }
type Found = At & { address: string; exact: boolean }
/** 운영자: 요청받은 주소에 핀을 맞추고 승인한다. */
export function PlaceRequests() {
  const { of } = useKinds()
  const db = useMemo(() => createClient(), []), [list, setList] = useState<Ask[] | null>(null), [sel, setSel] = useState<Ask | null>(null), [address, setAddress] = useState(''), [answer, setAnswer] = useState('')
  const [to, setTo] = useState<At | null>(null), [at, setAt] = useState<At | null>(null), [near, setNear] = useState<Found[] | null>(null), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  const load = useCallback(async () => { const { data, error } = await db.rpc('place_requests_wait'); if (error) setErr(errorText(error)); setList((data ?? []) as Ask[]) }, [db])
  useEffect(() => { load() }, [load])
  const find = async (q: string) => { const { data } = await db.rpc('find_address', { q }), l = (data ?? []) as Found[]; setNear(l); if (l[0]) setTo({ lat: l[0].lat, lng: l[0].lng }) }
  const pick = (a: Ask) => { setSel(a); setAddress(a.address); setAnswer(''); setSay(''); setErr(''); setTo(null); setAt(null); setNear(null); find(a.address); scrollTo(0, 0) }
  const reply = (ok: boolean) => start(async () => {
    const { error } = await db.rpc('answer_place_request', { request: sel!.id, ok, lat: ok ? at?.lat ?? null : null, lng: ok ? at?.lng ?? null : null, address, answer })
    if (error) { setErr(errorText(error)); return }
    setSay(ok ? `'${sel!.name}'을(를) 추가했어요.` : '거절했어요.'); setSel(null); setErr(''); await load()
  })
  return (
    <>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {sel ? <section className="card"><h2>{sel.name}</h2><p className="s">{of(sel.category).label} · {sel.who}님 요청</p>
        <label>주소<input value={address} maxLength={120} onChange={e => setAddress(e.target.value)} /></label>
        <div className="row"><button type="button" onClick={() => find(address)}>이 주소로 핀 옮기기</button><a className="btn" href={`https://map.naver.com/p/search/${encodeURIComponent(address)}`} target="_blank" rel="noopener noreferrer">네이버 지도에서 확인</a></div>
        {near && <p role="status">{!near.length ? '자료에서 이 주소를 찾지 못했어요. 지도를 움직여 직접 맞춰주세요.' : near[0].exact ? '주소를 찾아 핀을 옮겼어요. 맞는지 확인해주세요.' : `이 번호는 자료에 없어요. 가까운 '${near[0].address}'(으)로 옮겼으니 정확한 자리로 맞춰주세요.`}</p>}
        <PinMap to={to} onChange={setAt} />
        <label>답변 (선택)<input value={answer} maxLength={200} onChange={e => setAnswer(e.target.value)} placeholder="거절할 때 이유를 적어주세요" /></label>
        <div className="row"><button type="button" className="go" disabled={busy || !at || !near} onClick={() => reply(true)}>이 자리로 승인</button><button type="button" disabled={busy} onClick={() => reply(false)}>거절</button><button type="button" onClick={() => setSel(null)}>목록으로</button></div></section>
        : !list ? <p className="s">불러오는 중이에요…</p> : list.length ? <section className="card"><h2>기다리는 요청 {list.length}개</h2><ul className="list">{list.map(a => <li key={a.id}><span className="x"><b>{a.name}</b> <span className="tag">{of(a.category).label}</span><br /><span className="s">{a.address} · {a.who} · {ago(a.created_at)}</span></span><button type="button" onClick={() => pick(a)}>보기</button></li>)}</ul></section> : <p className="s">기다리는 요청이 없어요.</p>}
    </>
  )
}
