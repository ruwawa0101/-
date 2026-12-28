'use client'
import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { bucketSum, fill, inBucket, MAX_CATEGORIES, search, type BucketRow, type Category } from '@/lib/bucket'
import { BucketCard, type Us } from './BucketCard'
import { CategoryForm } from './CategoryForm'
import { Heart } from './Heart'

const TABS = [['all', '모두'], ['turn', '내 차례'], ['open', '채우는 중'], ['done', '완성']] as const
type Tab = typeof TABS[number][0]
export function BucketView({ rows: all, cats, us, today }: { rows: BucketRow[]; cats: Category[]; us: Us; today: string }) {
  const router = useRouter(), top = useRef<HTMLDivElement>(null), linked = !!us.partner
  const [tab, setTab] = useState<Tab>('all'), [sel, setSel] = useState('')
  const [cat, setCat] = useState(''), [q, setQ] = useState(''), [form, setForm] = useState<'' | 'new' | 'edit'>(''), [ok, setOk] = useState('')
  const rows = all.filter(r => inBucket(r, today)), sum = bucketSum(rows, linked, today), now = rows.find(r => r.place.id === sel)
  const pick = cats.find(c => c.id === cat), inCat = pick ? rows.filter(r => pick.places.includes(r.place.id)) : rows, found = search(inCat, cats, q), part = bucketSum(inCat, linked, today)
  const label = (c: Category) => c.name + (c.personal && linked ? ' · 나만' : '')
  const state = (r: BucketRow) => fill(r.notes, linked), of = (t: Tab) => found.filter(r => { const s = state(r); return t === 'all' || (t === 'turn' ? s === 3 : t === 'done' ? s === 2 : s < 2) })
  const rank = (r: BucketRow) => [r.place.visited_on ? 2 : 3, 1, 4, 0][state(r)]
  const list = of(tab).map((r, i) => ({ r, i })).sort((a, b) => rank(a.r) - rank(b.r) || a.i - b.i).map(x => x.r)
  const word = (r: BucketRow) => { const s = state(r); return s === 2 ? '완성' : s === 3 ? '내 차례' : s === 1 ? '상대방 차례' : r.notes.length ? '나만 보기' : r.place.visited_on ? '후기 남기기' : '가고 싶은 곳' }
  return (
    <>
      <section className="card" style={{ justifyItems: 'center', textAlign: 'center' }}><Heart state={sum.all && sum.done === sum.all ? 2 : sum.done ? 1 : 0} size={84} /><h2>{sum.all ? `${sum.all}곳 중 ${sum.done}곳 채웠어요` : '첫 버킷을 담아보세요'}</h2><span className="bar"><i style={{ width: `${sum.all ? sum.done / sum.all * 100 : 0}%` }} /></span>
        <p className="s">{linked ? '저장한 장소에 다녀와서 둘 다 후기를 남기면 하트가 꽉 차요. 우리 둘만 볼 수 있어요.' : '저장한 장소에 다녀와 후기를 남기면 채워져요. 나만 볼 수 있어요.'}</p></section>
      <div ref={top} style={{ scrollMarginTop: 12 }} hidden={!now}>{now && <BucketCard key={sel} place={sel} title={now.place.name} us={us} today={today} onSaved={() => router.refresh()} onClose={() => setSel('')} />}</div>
      <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder="장소, 지역, 카테고리, 후기 검색" aria-label="버킷 검색" />
      <div className="stack"><div className="row sp"><b>카테고리</b><button type="button" onClick={() => { setOk(cats.length >= MAX_CATEGORIES ? `카테고리는 ${MAX_CATEGORIES}개까지 만들 수 있어요.` : ''); if (cats.length < MAX_CATEGORIES) setForm('new') }}>+ 새 카테고리</button></div>
        {cats.length ? <div className="chips" role="group" aria-label="카테고리">{[{ id: '', name: '전체', n: rows.length }, ...cats.map(c => ({ id: c.id, name: label(c), n: rows.filter(r => c.places.includes(r.place.id)).length }))].map(c => <button key={c.id} type="button" aria-pressed={(pick?.id ?? '') === c.id} onClick={() => { setCat(c.id); setForm(''); setOk('') }}>{c.name} {c.n}</button>)}</div> : <p className="s">봄에 가기, 기념일처럼 직접 이름을 붙여 묶어보세요.</p>}
        {ok && <p role="status"><b>{ok}</b></p>}
        {form && <CategoryForm key={form + cat} now={form === 'edit' ? pick : undefined} places={rows.map(r => r.place)} linked={linked} onCancel={() => setForm('')} onDone={(text, id) => { if (form === 'new') { setTab('all'); setQ('') } setCat(id); setForm(''); setOk(text); router.refresh() }} />}
        {pick && !form && <div className="row sp"><p><b>{label(pick)}</b><br /><span className="s">{part.all ? `${part.all}곳 중 ${part.done}곳 채웠어요` : '아직 담은 곳이 없어요'}</span></p><button type="button" onClick={() => { setOk(''); setForm('edit') }}>고치기</button></div>}
      </div>
      <div className="row">{TABS.filter(([k]) => linked || k !== 'turn').map(([k, name]) => <button key={k} type="button" aria-pressed={tab === k} onClick={() => setTab(k)}>{name} {of(k).length}</button>)}</div>
      {list.length ? <ul className="bucket-grid">{list.map(r => <li key={r.place.id}><button type="button" className={`f${state(r)}`} aria-expanded={sel === r.place.id} onClick={() => { setSel(r.place.id); requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'start' })) }}><Heart state={state(r)} size={58} /><b>{r.place.name}</b><span className="s">{word(r)}</span>{cats.filter(c => c.id !== pick?.id && c.places.includes(r.place.id)).slice(0, 1).map(c => <span key={c.id} className="s">{c.name}</span>)}</button></li>)}</ul>
        : <div className="stack" style={{ justifyItems: 'center' }}><p className="s" role="status">{!rows.length ? '지도에서 가고 싶은 곳을 저장해보세요.' : q.trim() ? `‘${q.trim()}’에 맞는 곳이 없어요.` : pick && !inCat.length ? '고치기를 눌러 장소를 담아보세요.' : '여기에 해당하는 곳이 없어요.'}</p>
          {q.trim() && ((pick || tab !== 'all') && search(rows, cats, q).length ? <button type="button" onClick={() => { setCat(''); setTab('all') }}>버킷 전체에서 찾기</button> : <button type="button" onClick={() => setQ('')}>검색 지우기</button>)}</div>}
      <Link className="btn go" href="/map">지도에서 더 담기</Link>
    </>
  )
}
