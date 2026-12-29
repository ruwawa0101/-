'use client'
import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { errorText } from '@/lib/errors'
import { signPhotos, small, withThumbs } from '@/lib/feed'
import { SIDO } from '@/lib/recent'
import { createClient } from '@/lib/supabase/client'
import { CatIcon } from './CatIcon'
import { useKinds } from './Kinds'
import { tone } from '@/lib/kinds'

type Row = { id: string; name: string; category: string; address: string; rank: number; teams: number; likes: number; stars: number | null; photo: string | null }
/** 피드에 많이 올라온 장소. 전체를 고르면 카테고리마다 3곳씩 보여준다. */
export function PlaceRanks({ first }: { first: string }) {
  const db = useMemo(() => createClient(), []), { shown, of } = useKinds(), [kind, setKind] = useState(shown.some(k => k.key === first) ? first : ''), [region, setRegion] = useState(''), [month, setMonth] = useState(false), [list, setList] = useState<Row[] | null>(null), [urls, setUrls] = useState<Record<string, string>>({}), [err, setErr] = useState('')
  useEffect(() => {
    let gone = false; setList(null)
    db.rpc('place_ranks', { kind, region, month }).then(async ({ data, error }) => { if (gone) return; if (error) { setErr(errorText(error)); setList([]); return } const l = data as Row[], got = await signPhotos(db, withThumbs(l.flatMap(r => r.photo ?? []))); if (!gone) { setErr(''); setUrls(u => ({ ...u, ...got })); setList(l) } })
    return () => { gone = true }
  }, [db, kind, region, month])
  const rows = (l: Row[]) => <ol className="list prank">{l.map(r => { const k = of(r.category), img = r.photo ? small(urls, r.photo) : ''; return <li key={r.id}><span className={`n n${r.rank}`}>{r.rank}</span><Link className="pic" href={`/map?id=${r.id}`} aria-hidden="true" tabIndex={-1} style={tone(k.color)}>{img ? <img src={img} alt="" loading="lazy" /> : <CatIcon icon={k.icon} size={28} />}</Link><Link className="x" href={`/map?id=${r.id}`}><b>{r.name}</b><br /><span className="s">{r.address.split(' ').slice(0, 2).join(' ')}</span><br /><span className="s">{[`${r.teams}팀이 올렸어요`, r.likes > 0 && `♥ ${r.likes}`, r.stars && `★ ${(+r.stars).toFixed(1)}`].filter(Boolean).join(' · ')}</span></Link></li> })}</ol>
  const groups = kind ? [] : shown.filter(k => list?.some(r => r.category === k.key))
  return (
    <>
      <div className="chips" role="group" aria-label="카테고리">{['', ...shown.map(k => k.key)].map(c => <button key={c} type="button" aria-pressed={kind === c} onClick={() => setKind(c)}>{c ? of(c).label : '전체'}</button>)}</div>
      <div className="row sp"><span className="row">{([[false, '모든 기간'], [true, '이번 달']] as const).map(([v, n]) => <button key={n} type="button" aria-pressed={month === v} onClick={() => setMonth(v)}>{n}</button>)}</span><select aria-label="지역" style={{ width: 'auto' }} value={region} onChange={e => setRegion(e.target.value)}><option value="">전국</option>{SIDO.map(s => <option key={s}>{s}</option>)}</select></div>
      {err && <p className="err" role="alert">{err}</p>}
      {!list ? <p className="s">불러오는 중이에요…</p> : !list.length ? <section className="card"><p>{month ? '이번 달에는' : '아직'} 순위에 오른 {kind ? `${of(kind).label} ` : ''}장소가 없어요.</p><p className="s">피드 글에 장소를 넣고 모두에게 공개하면 순위에 들어가요.</p><Link className="btn go" href="/feed?new=1">첫 주인공 되기</Link></section>
        : kind ? <section className="card"><h2>{of(kind).label} 순위</h2>{rows(list)}</section>
        : groups.map(k => <section key={k.key} className="card"><div className="row sp"><h2>{k.label}</h2><button type="button" className="link" onClick={() => { setKind(k.key); scrollTo(0, 0) }}>더 보기</button></div>{rows(list.filter(r => r.category === k.key))}</section>)}
      <p className="s">공개 글을 올린 팀이 많은 순서예요. 같으면 받은 좋아요, 별점 순서로 정해요. 한 팀이 여러 번 올려도 한 번만 세요.</p>
    </>
  )
}
