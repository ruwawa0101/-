'use client'
import { useState } from 'react'
import { ago } from '@/lib/dates'
import { useKinds } from './Kinds'
import { PinMap } from './PinMap'
import { useAdmin } from './useAdmin'

type At = { lat: number; lng: number }
type Report = At & { place: string; kind: 'duplicate' | 'closed' | 'wrong' | 'dates'; ends: string | null; ends_on: string | null; n: number; at: string; name: string; category: string; address: string; status: string; same: { id: string; name: string; address: string; meters: number } | null }
const KIND = { duplicate: '같은 장소가 또 있어요', closed: '문을 닫았어요', wrong: '정보가 달라요', dates: '끝나는 날이 달라요' }
/** 운영자: 폐업, 중복, 틀린 정보 신고를 처리한다. */
export function AdminPlaces() {
  const { of } = useKinds(), { db, data, say, err, busy, run } = useAdmin<Report[]>('admin_place_reports'), [sel, setSel] = useState<Report | null>(null), [name, setName] = useState(''), [address, setAddress] = useState(''), [to, setTo] = useState<At | null>(null), [at, setAt] = useState<At | null>(null), [note, setNote] = useState(''), [sure, setSure] = useState('')
  const fix = (r: Report) => { setSel(r); setName(r.name); setAddress(r.address); setTo({ lat: r.lat, lng: r.lng }); setAt({ lat: r.lat, lng: r.lng }); setNote(''); scrollTo(0, 0) }
  const find = async () => { const { data } = await db.rpc('find_address', { q: address }), l = (data ?? []) as (At & { address: string; exact: boolean })[]; if (l[0]) setTo({ lat: l[0].lat, lng: l[0].lng }); setNote(!l.length ? '자료에서 이 주소를 찾지 못했어요. 지도를 움직여 직접 맞춰주세요.' : l[0].exact ? '주소를 찾아 핀을 옮겼어요.' : `가까운 '${l[0].address}'(으)로 옮겼어요. 정확한 자리로 맞춰주세요.`) }
  const act = (r: Report, a: string, text: string) => run('answer_place_report', { place: r.place, kind: r.kind, act: a }, text, () => setSure(''))
  const naver = (q: string) => <a className="btn" href={`https://map.naver.com/p/search/${encodeURIComponent(q)}`} target="_blank" rel="noopener noreferrer">네이버 지도에서 확인</a>
  return (
    <>
      {say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {sel ? <form className="card" onSubmit={e => { e.preventDefault(); run('fix_place', { place: sel.place, name, address, lat: at?.lat ?? null, lng: at?.lng ?? null }, '장소 정보를 고쳤어요.', () => setSel(null)) }}><h2>장소 정보 고치기</h2><label>이름<input value={name} maxLength={80} required onChange={e => setName(e.target.value)} /></label><label>주소<input value={address} maxLength={120} onChange={e => setAddress(e.target.value)} /></label>
        <div className="row"><button type="button" onClick={find}>이 주소로 핀 옮기기</button>{naver(address || name)}</div>{note && <p role="status">{note}</p>}<PinMap to={to} onChange={setAt} />
        <div className="row"><button className="go" disabled={busy || !at}>저장</button><button type="button" onClick={() => setSel(null)}>취소</button></div></form>
        : !data ? <p className="s">불러오는 중이에요…</p> : !data.length ? <p className="s">확인할 장소 신고가 없어요.</p> : data.map(r => { const id = r.place + r.kind; return <section key={id} className="card"><div className="row sp"><h2>{r.name}</h2><span className="s">{r.n}명 · {ago(r.at)}</span></div><p><span className="tag">{KIND[r.kind]}</span> <span className="s">{of(r.category).label} · {r.address || '주소 없음'}{r.status === 'closed' && ' · 이미 닫은 곳'}</span></p>
          {r.kind === 'dates' && <p className="note">지금 적힌 날: {r.ends_on ?? '없음'}<br /><b>회원이 알려준 날: {r.ends}</b></p>}
          {r.kind === 'duplicate' && <p className="note">{r.same ? <>같다고 한 곳: <b>{r.same.name}</b><br /><span className="s">{r.same.address} · {r.same.meters}m 떨어져 있어요</span></> : '같다고 한 장소가 이미 없어졌어요.'}</p>}
          {sure === id ? <><p>{r.kind === 'closed' ? '문을 닫은 곳으로 표시할까요? 지도와 검색에서 빠지고, 저장한 회원에게는 닫은 곳으로 보여요.' : `'${r.same?.name}'(으)로 합칠까요? 저장, 후기, 글, 점수가 모두 옮겨지고 되돌릴 수 없어요.`}</p><div className="row"><button type="button" className="go" disabled={busy} onClick={() => act(r, r.kind === 'closed' ? 'close' : 'merge', r.kind === 'closed' ? '닫은 곳으로 표시했어요.' : '한 장소로 합쳤어요.')}>{r.kind === 'closed' ? '닫은 곳으로 표시' : '합치기'}</button><button type="button" onClick={() => setSure('')}>취소</button></div></>
            : <div className="row">{r.kind === 'wrong' ? <button type="button" className="go" onClick={() => fix(r)}>고치기</button> : r.kind === 'dates' ? <button type="button" className="go" disabled={busy} onClick={() => act(r, 'dates', '끝나는 날을 바꿨어요.')}>이 날짜로 바꾸기</button> : (r.kind === 'closed' || r.same) && <button type="button" className="go" onClick={() => setSure(id)}>{r.kind === 'closed' ? '닫은 곳으로 표시' : '한 장소로 합치기'}</button>}<button type="button" disabled={busy} onClick={() => act(r, 'keep', '그대로 두었어요.')}>문제없어요</button>{naver(`${r.address.split(' ').slice(0, 2).join(' ')} ${r.name}`)}</div>}</section> })}
    </>
  )
}
