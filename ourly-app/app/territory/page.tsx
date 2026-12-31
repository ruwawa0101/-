import { Head } from '@/components/Head'
import type { Metadata } from 'next'
import { MapTabs } from '@/components/MapTabs'
import { Territory } from '@/components/Territory'
import { loadUs } from '@/lib/couple'
import type { Spot } from '@/lib/territory'

export const metadata: Metadata = { title: '지역 점령' }
export default async function TerritoryPage() {
  const { db, couple, partner } = await loadUs('/territory'), { data, error } = await db.rpc('territory_map')
  if (error) throw new Error('territory')
  return <main><Head title="지도" /><MapTabs at="territory" /><Territory map={data as Spot[]} linked={couple?.status === 'active' && !!partner} /></main>
}
