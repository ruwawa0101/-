'use client'
import { useEffect, useMemo, useState } from 'react'
import { getHome, setHome } from '@/lib/home'
import { createClient } from '@/lib/supabase/client'
import { PinMap } from './PinMap'

type At = { lat: number; lng: number }
/** 집 근처 보호. 위치는 이 휴대폰에만 저장한다. */
export function HomeGuard() {
  const db = useMemo(() => createClient(), []), [has, setHas] = useState<boolean | null>(null), [open, setOpen] = useState(false), [q, setQ] = useState(''), [to, setTo] = useState<At | null>(null), [at, setAt] = useState<At | null>(null), [say, setSay] = useState('')
  useEffect(() => setHas(!!getHome()), [])
  const find = async () => { const { data } = await db.rpc('find_address', { q: q.trim() }), l = (data ?? []) as At[]; if (l[0]) { setTo({ lat: l[0].lat, lng: l[0].lng }); setSay('핀을 옮겼어요. 지도를 움직여 정확히 맞춰주세요.') } else setSay('주소를 찾지 못했어요. 지도를 움직여 직접 맞춰주세요.') }
  const save = () => { if (!at) return; setSay(setHome(at) ? '저장했어요. 이제 집 근처를 공개하기 전에 물어볼게요.' : '이 휴대폰에 저장하지 못했어요.'); setHas(!!getHome()); setOpen(false) }
  return (
    <section className="card"><h2>집 근처 보호</h2><p className="s">집에서 500m 안에 있는 장소, 글, 후기, 코스를 모두에게 공개하려 하면 먼저 물어봐요. 일정에 집을 넣으면 이동 시간도 계산해요. 집 위치는 <b>이 휴대폰에만</b> 저장하고 우리 서버로 보내지 않아요. 상대방에게도 보이지 않아요.</p>
      {say && <p role="status"><b>{say}</b></p>}
      {open ? <><label>주소로 찾기 (선택)<input value={q} maxLength={60} autoComplete="off" onChange={e => setQ(e.target.value)} placeholder="예: 성동구 연무장길 12" /></label><button type="button" disabled={q.trim().length < 3} onClick={find}>이 주소로 핀 옮기기</button><PinMap to={to} onChange={setAt} /><div className="row"><button type="button" className="go" disabled={!at} onClick={save}>이 자리로 저장</button><button type="button" onClick={() => setOpen(false)}>취소</button></div></>
        : has !== null && <div className="row"><button type="button" onClick={() => { setSay(''); setTo(getHome()); setOpen(true) }}>{has ? '집 위치 바꾸기' : '집 위치 정하기'}</button>{has && <button type="button" onClick={() => { setHome(null); setHas(false); setSay('집 위치를 지웠어요.') }}>지우기</button>}</div>}
    </section>
  )
}
