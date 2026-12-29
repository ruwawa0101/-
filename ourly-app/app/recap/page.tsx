import type { Metadata } from 'next'
import { Recap } from '@/components/Recap'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'
import { today } from '@/lib/dates'
import type { Post } from '@/lib/feed'
import type { Place } from '@/lib/place'

export const metadata: Metadata = { title: '이달의 우리' }
export default async function RecapPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const q = (await searchParams).m, now = today(), { db, me, partner, couple } = await loadUs('/recap'), on = couple?.status === 'active' && !!partner
  const m = /^20\d\d-(0[1-9]|1[0-2])$/.test(q ?? '') && q! <= now.slice(0, 7) ? q! : now.slice(0, 7)
  const [posts, days, places, courses] = await Promise.all([db.rpc('posts_in', { month: `${m}-01` }), db.rpc('our_days'), db.rpc('our_places'), db.from('courses').select('done_on')])
  if (posts.error || days.error || places.error) throw new Error('recap')
  const list = (posts.data as { list: Post[] }).list, been = (places.data as Place[]).filter(p => p.visited_on?.startsWith(m)), all = new Set([...(days.data as string[]), ...been.map(p => p.visited_on!), ...(courses.data ?? []).flatMap(c => c.done_on ?? [])].filter(d => d.startsWith(m)))
  const spots = [...new Set([...list.flatMap(p => p.place?.name ?? []), ...been.map(p => p.name)])]
  return <main><Top title={`이달의 ${on ? '우리' : '나'}`} /><Recap key={m} m={m} now={now.slice(0, 7)} who={on ? couple.name || `${me.nickname} ♥ ${partner.nickname}` : me.nickname} days={all.size} spots={spots} posts={list.length} photos={list.flatMap(p => p.photos).slice(0, 40)} linked={on} /></main>
}
