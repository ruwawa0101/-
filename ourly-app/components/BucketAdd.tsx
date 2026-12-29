'use client'
import { useEffect, useMemo, useState, useTransition } from 'react'
import Link from 'next/link'
import type { Category, Item } from '@/lib/bucket'
import { errorText } from '@/lib/errors'
import type { Place } from '@/lib/place'
import { createClient } from '@/lib/supabase/client'
import { CategoryPick } from './CategoryPick'

const IDEAS = ['장보기', '캠핑 가기', '같이 요리하기', '별 보러 가기', '커플 사진 찍기', '서로에게 편지 쓰기']
/** 버킷에 담기. 장소는 있어도 되고 없어도 된다. */
export function BucketAdd({ items, cats, linked, onSaved }: { items: Item[]; cats: Category[]; linked: boolean; onSaved: () => void }) {
  const db = useMemo(() => createClient(), []), [name, setName] = useState(''), [spot, setSpot] = useState<Place | null>(null), [cat, setCat] = useState<string | null>(null)
  const [q, setQ] = useState(''), [found, setFound] = useState<Place[] | null>(null), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  useEffect(() => {
    if (q.trim().length < 2) { setFound(null); return }
    let gone = false
    const t = setTimeout(async () => { const { data } = await db.rpc('search_places', { q: q.trim() }); if (!gone) setFound(((data ?? []) as Place[]).slice(0, 6)) }, 300)
    return () => { gone = true; clearTimeout(t) }
  }, [db, q])
  const add = (title: string, place: Place | null) => {
    if (!title.trim() && !place) { setErr('이름을 적거나 장소를 골라주세요.'); return }
    start(async () => {
      const { error } = await db.rpc('add_bucket', { title: title.trim(), place: place?.id ?? null, category: cat })
      if (error) { setErr(errorText(error)); return }
      setErr(''); setSay(`담았어요: ${title.trim() || place!.name}`); setName(n => n.trim() === title.trim() ? '' : n); if (place) { setSpot(null); setQ('') }
      onSaved()
    })
  }
  const ideas = IDEAS.filter(i => !items.some(x => x.name === i)).slice(0, 4), had = spot && items.some(i => i.id === spot.id)
  return (
    <>
      {say && <p role="status"><b>{say}</b></p>}
      <section className="card" aria-label="버킷 추가">
        <label>이름<input value={name} maxLength={40} autoComplete="off" onChange={e => { setName(e.target.value); setErr(''); setSay('') }} placeholder="예: 캠핑 가기" /></label>
        {spot ? <div className="stack"><b>장소</b><div className="row"><span className="picked">{spot.name}</span><button type="button" className="link" onClick={() => { setSpot(null); setQ('') }}>빼기</button></div>{had && <p className="s">이미 버킷에 있는 장소예요. 적은 이름과 고른 카테고리로 바뀌어요.</p>}</div>
          : <div className="stack"><label>장소 (선택)<input type="search" value={q} autoComplete="off" onChange={e => { setQ(e.target.value); setErr('') }} placeholder="장소나 주소 찾기" /></label>
            {found && q.trim() ? found.length ? <ul className="places">{found.map(p => <li key={p.id}><button type="button" onClick={() => { setSpot(p); setSay('') }}><span><b>{p.name}</b><br /><span className="s">{p.address}</span></span></button></li>)}</ul> : <p className="s">등록된 장소가 없어요. 이름만 적어 담거나 <Link href={`/map?q=${encodeURIComponent(q.trim())}`}>지도에서 장소를 추가</Link>해주세요.</p> : <p className="s">장보기처럼 장소가 없어도 괜찮아요.</p>}</div>}
        <CategoryPick cats={cats} value={cat ? [cat] : []} linked={linked} onPick={id => { setCat(id); onSaved() }} />
        {err && <p className="err" role="alert">{err}</p>}
        <button type="button" className="go" disabled={busy} onClick={() => add(name, spot)}>{busy ? '잠시만요…' : '추가하기'}</button>
      </section>
      {ideas.length > 0 && <div className="stack"><b>이런 건 어때요?</b><div className="row" role="group" aria-label="추천">{ideas.map(i => <button key={i} type="button" disabled={busy} onClick={() => add(i, null)}>+ {i}</button>)}</div></div>}
    </>
  )
}
