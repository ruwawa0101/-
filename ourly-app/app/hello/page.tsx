import type { Metadata } from 'next'
import { Tour } from '@/components/Tour'
import { safeNext } from '@/lib/safe-next'

export const metadata: Metadata = { title: 'Ourly 둘러보기' }
export default async function Hello({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const q = await searchParams
  return <main><Tour next={safeNext(typeof q.next === 'string' ? q.next : '/')} /></main>
}
