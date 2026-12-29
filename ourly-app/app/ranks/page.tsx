import type { Metadata } from 'next'
import { PlaceRanks } from '@/components/PlaceRanks'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'

export const metadata: Metadata = { title: '장소 순위' }
export default async function Ranks({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const kind = (await searchParams).kind; await loadUs('/ranks')
  return <main><Top title="장소 순위" back="/feed?tab=all" /><PlaceRanks first={typeof kind === 'string' ? kind : ''} /></main>
}
