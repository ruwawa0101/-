import type { Metadata } from 'next'
import Link from 'next/link'
import { CatIcon } from '@/components/CatIcon'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'
import { findKind } from '@/lib/kinds'
import { loadKinds } from '@/lib/kinds-server'
import type { Place } from '@/lib/place'
import { goal, SIDO, sidoOf } from '@/lib/recent'

export const metadata: Metadata = { title: '방문 스탬프' }
export default async function Stamps() {
  const { db } = await loadUs('/stamps'), { data, error } = await db.rpc('our_places')
  if (error) throw new Error('stamps')
  const kinds = await loadKinds(), list = (data as Place[]).filter(p => p.visited_on).sort((a, b) => a.visited_on! < b.visited_on! ? 1 : -1), n = list.length, next = goal(n)
  const towns = [...new Set(list.map(p => sidoOf(p.address)).filter(Boolean))]
  return (
    <main>
      <Top title="방문 스탬프" />
      <section className="card"><div className="row sp"><h2>스탬프 {n}개</h2><span className="s">다음 목표 {next}개</span></div><span className="bar"><i style={{ width: `${next ? n / next * 100 : 0}%` }} /></span>
        <p className="s">전국 {SIDO.length}개 시·도 중 {towns.length}곳에 다녀왔어요{towns.length > 0 && ` · ${towns.join(', ')}`}</p></section>
      <ul className="stamps">{list.map((p, i) => <li key={p.id}><Link href={`/map?id=${p.id}`} style={{ color: findKind(kinds, p.category).color, rotate: `${[-7, 4, -3, 8, -5][i % 5]}deg` }} aria-label={`${p.name} 스탬프`}><CatIcon icon={findKind(kinds, p.category).icon} size={32} />{p.visited_on!.slice(2).replaceAll('-', '.')}</Link>{p.name}</li>)}
        {Array.from({ length: Math.min(6, next - n) }, (_, i) => <li key={i}><i>{n + i + 1}</i></li>)}</ul>
      <p className="s">지도에서 다녀온 날을 적으면 스탬프가 찍혀요.</p>
    </main>
  )
}
