'use client'
import { useMemo, useState } from 'react'
import Link from 'next/link'
import { setSaved } from '@/app/map/actions'
import type { Category as Group } from '@/lib/bucket'
import { errorText } from '@/lib/errors'
import type { Place } from '@/lib/place'
import { area, SIDO, sidoNames, sidoOf } from '@/lib/recent'
import { createClient } from '@/lib/supabase/client'
import { useKinds } from './Kinds'

export function Picker({ ours, bucket, groups, linked, today }: { ours: Place[]; bucket: string[]; groups: Group[]; linked: boolean; today: string }) {
  const { shown, of } = useKinds(), db = useMemo(() => createClient(), []), [kind, setKind] = useState(''), [town, setTown] = useState(''), [from, setFrom] = useState('')
  const [got, setGot] = useState<{ place: Place; saved: boolean } | null>(null), [say, setSay] = useState(''), [busy, setBusy] = useState(false)
  const open = (p: { ends_on: string | null; starts_on: string | null }) => (!p.ends_on || p.ends_on >= today) && (!p.starts_on || p.starts_on <= today)
  const been = new Set(ours.filter(p => p.visited_on).map(p => p.id))
  const pool = ours.filter(p => !p.visited_on && !p.closed && open(p) && (!kind || p.category === kind) && (!town || sidoOf(p.address) === town) && (from === 'bucket' ? bucket.includes(p.id) : groups.find(g => g.id === from)?.places.includes(p.id)))
  const wide = async (): Promise<Place[]> => {
    // 장소 번호가 무작위라서, 아무 번호나 하나 골라 그 뒤에서 찾으면 고르게 뽑힌다.
    const start = crypto.randomUUID(), ask = (after: boolean) => {
      let q = db.from('places').select('id, name, category, address, lat, lng, link, starts_on, ends_on, is_public').eq('is_public', true).eq('status', 'open')
      if (kind) q = q.eq('category', kind)
      if (town) q = q.in('sido', sidoNames(town))
      return (after ? q.gte('id', start) : q.lt('id', start)).order('id').limit(30)
    }
    const fit = (list: unknown) => (list as Place[]).filter(p => !been.has(p.id) && open(p) && p.id !== got?.place.id)
    for (const after of [true, false]) {
      const { data, error } = await ask(after)
      if (error) throw new Error(errorText(error))
      const list = fit(data ?? [])
      if (list.length) return list.slice(0, 1)
    }
    return got ? [got.place] : []
  }
  const roll = async () => {
    setBusy(true); setSay('')
    try {
      const others = pool.filter(p => p.id !== got?.place.id), list = from ? (others.length ? others : pool) : (await Promise.all([wide(), new Promise(r => setTimeout(r, 500))]))[0]
      const p = list[Math.floor(Math.random() * list.length)]
      setGot(p ? { place: p, saved: ours.some(o => o.id === p.id && o.saved) } : null)
      if (!p) setSay('조건에 맞는 곳이 없어요. 조건을 바꿔보세요.')
    } catch (e) { setSay((e as Error).message) }
    setBusy(false)
  }
  const change = (f: (v: string) => void) => (e: { target: { value: string } }) => { f(e.target.value); setGot(null); setSay('') }
  const p = got?.place
  return (
    <>
      <section className="card" style={{ justifyItems: 'center', textAlign: 'center' }}><img src="/characters/couple.webp" alt="" width={220} height={108} />
        <div aria-live="polite">{busy ? <h2>두근두근, 고르는 중…</h2> : p ? <><p className="s">오늘은 여기 어때요?</p><h2>{p.name}</h2><p className="s">{[area(p), of(p.category).label, p.ends_on && `${p.ends_on.replaceAll('-', '.')}까지`].filter(Boolean).join(' · ')}</p></> : <><h2>어디로 갈지 못 정했나요?</h2><p className="s">아직 안 가본 곳에서 골라드릴게요</p></>}</div>
        {p && !busy && <div className="row" style={{ justifyContent: 'center' }}><Link className="btn" href={`/map?id=${p.id}`}>자세히</Link>{!got.saved && <button type="button" onClick={async () => { const r = await setSaved(p.id, true); if (r.error) setSay(r.error); else { setGot({ place: p, saved: true }); setSay('버킷리스트에 담았어요.') } }}>저장</button>}<Link className="btn" href={`/courses?add=${p.id}`}>코스에 담기</Link></div>}
        {say && <p role="status">{say}</p>}
        <button type="button" className="go" style={{ width: '100%' }} disabled={busy || (!!from && !pool.length)} onClick={roll}>{p ? '다시 뽑기' : '뽑기'}</button>
        {from && <p className="s">{pool.length ? `후보 ${pool.length}곳` : '여기에는 아직 안 가본 곳이 없어요.'}</p>}</section>
      <section className="card"><div className="two"><label>종류<select value={kind} onChange={change(setKind)}><option value="">상관없음</option>{shown.map(k => <option key={k.key} value={k.key}>{k.label}</option>)}</select></label>
        <label>지역<select value={town} onChange={change(setTown)}><option value="">전국</option>{SIDO.map(c => <option key={c}>{c}</option>)}</select></label></div>
        <label>어디에서 뽑을까요?<select value={from} onChange={change(setFrom)}><option value="">모든 장소</option><option value="bucket">{linked ? '우리' : '내'} 버킷리스트</option>{groups.map(g => <option key={g.id} value={g.id}>버킷 · {g.name}</option>)}</select></label></section>
    </>
  )
}
