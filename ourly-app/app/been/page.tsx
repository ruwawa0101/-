import { Head } from '@/components/Head'
import type { Metadata } from 'next'
import { MapTabs } from '@/components/MapTabs'
import { OurMap } from '@/components/OurMap'
import { loadUs } from '@/lib/couple'
import type { Place } from '@/lib/place'

export const metadata: Metadata = { title: '지도 채우기' }
export default async function Been() {
  const { db, couple, partner } = await loadUs('/been'), { data, error } = await db.rpc('our_places')
  if (error) throw new Error('been')
  return <main><Head title="지도" /><MapTabs at="been" /><OurMap places={(data as Place[]).filter(p => p.visited_on)} linked={couple?.status === 'active' && !!partner} /></main>
}
