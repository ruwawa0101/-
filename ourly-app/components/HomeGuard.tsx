'use client'
import { useEffect, useMemo, useState } from 'react'
import { getHome, setHome } from '@/lib/home'
import { errorText } from '@/lib/errors'
import type { Home } from '@/lib/plan'
import { createClient } from '@/lib/supabase/client'
import { PinMap } from './PinMap'

type At = { lat: number; lng: number }
/** 집 위치. 이 휴대폰에만 두고, 켰을 때만 대략적인 위치를 상대방과 함께 쓴다. */
export function HomeGuard() {
  const db = useMemo(() => createClient(), []), [has, setHas] = useState<boolean | null>(null), [open, setOpen] = useState(false), [q, setQ] = useState(''), [to, setTo] = useState<At | null>(null), [at, setAt] = useState<At | null>(null), [say, setSay] = useState('')
  const [homes, setHomes] = useState<Home[] | null>(null), [busy, setBusy] = useState(false), mine = homes?.find(h => h.mine), other = homes?.find(h => !h.mine)
  const load = () => db.rpc('our_homes').then(({ data }) => { if (data) setHomes(data as Home[]) })
  useEffect(() => { setHas(!!getHome()); load() }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const share = async (h: At | null, text: string) => { setBusy(true); const { error } = await db.rpc('share_home', h ? { lat: +h.lat.toFixed(3), lng: +h.lng.toFixed(3) } : {}); setBusy(false); setSay(error ? errorText(error) : text); await load(); return !error }
  const find = async () => { const { data } = await db.rpc('find_address', { q: q.trim() }), l = (data ?? []) as At[]; if (l[0]) { setTo({ lat: l[0].lat, lng: l[0].lng }); setSay('핀을 옮겼어요. 지도를 움직여 정확히 맞춰주세요.') } else setSay('주소를 찾지 못했어요. 지도를 움직여 직접 맞춰주세요.') }
  const save = () => { if (!at) return; setSay(setHome(at) ? '저장했어요. 이제 집 근처를 공개하기 전에 물어볼게요.' : '이 휴대폰에 저장하지 못했어요.'); setHas(!!getHome()); setOpen(false); if (mine?.at) share(at, '집 위치를 바꿨어요. 상대방에게도 바뀐 위치로 계산돼요.') }
  return (
    <section className="card" id="home"><h2>집 위치</h2><p className="s">집에서 500m 안에 있는 장소, 글, 후기, 코스를 모두에게 공개하려 하면 먼저 물어봐요. 일정에 집을 넣으면 이동 시간도 계산해요. 함께 쓰기를 켜지 않으면 <b>이 휴대폰에만</b> 저장돼요.</p>
      {say && <p role="status"><b>{say}</b></p>}
      {open ? <><label>주소로 찾기 (선택)<input value={q} maxLength={60} autoComplete="off" onChange={e => setQ(e.target.value)} placeholder="예: 성동구 연무장길 12" /></label><button type="button" disabled={q.trim().length < 3} onClick={find}>이 주소로 핀 옮기기</button><PinMap to={to} onChange={setAt} /><div className="row"><button type="button" className="go" disabled={!at} onClick={save}>이 자리로 저장</button><button type="button" onClick={() => setOpen(false)}>취소</button></div></>
        : has !== null && <div className="row"><button type="button" onClick={() => { setSay(''); setTo(getHome()); setOpen(true) }}>{has ? '집 위치 바꾸기' : '집 위치 정하기'}</button>{has && <button type="button" onClick={() => { setHome(null); setHas(false); if (mine?.at) share(null, '집 위치를 지웠어요. 상대방에게도 보이지 않아요.'); else setSay('집 위치를 지웠어요.') }}>지우기</button>}</div>}
      {other && !open && <div className="stack" style={{ gap: 8 }}><div className="row sp" style={{ flexWrap: 'nowrap' }}><p><b>상대방과 함께 쓰기</b><br /><span className="s">{has || mine?.at ? `켜면 ${other.name}님 일정에서도 내 집까지 이동 시간이 나와요.` : '집 위치를 먼저 정해주세요.'}</span></p><button type="button" className="onoff" role="switch" aria-checked={!!mine?.at} aria-label="집 위치를 상대방과 함께 쓰기" disabled={busy || (!has && !mine?.at)} onClick={() => mine?.at ? share(null, '이제 상대방에게 보이지 않아요.') : share(getHome(), `켰어요. ${other.name}님과 둘만 써요.`)}><i /></button></div>
        <p className="s">주소는 보내지 않고, 100m쯤으로 뭉갠 위치만 서버에 저장해요. 우리 둘만 쓰고, 끄거나 연결을 끊으면 상대방은 볼 수 없어요.</p>
        <p className="s">{other.name}네 집: {other.at ? '함께 쓰는 중이에요.' : `아직 없어요. ${other.name}님 휴대폰의 같은 화면에서 켜면 돼요.`}</p></div>}
    </section>
  )
}
