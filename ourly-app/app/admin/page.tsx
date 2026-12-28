import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PlaceRequests } from '@/components/PlaceRequests'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'

export const metadata: Metadata = { title: '운영자 화면' }
export default async function Admin() {
  const { db } = await loadUs('/admin'), { data } = await db.rpc('am_admin')
  if (data !== true) notFound()
  return <main><Top title="장소 추가 요청" back="/settings" /><PlaceRequests /></main>
}
