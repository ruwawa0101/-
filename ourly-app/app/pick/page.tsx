import type { Metadata } from 'next'
import { Picker } from '@/components/Picker'
import { Top } from '@/components/Top'
import type { BucketRow, Category } from '@/lib/bucket'
import { loadUs } from '@/lib/couple'
import { today } from '@/lib/dates'
import type { Place } from '@/lib/place'

export const metadata: Metadata = { title: '데이트 뽑기' }
export default async function Pick() {
  const { db, couple, partner } = await loadUs('/pick')
  const [places, groups, bucket] = await Promise.all([db.rpc('our_places'), db.rpc('our_bucket_categories'), db.rpc('our_bucket')])
  if (places.error || groups.error || bucket.error) throw new Error('pick')
  return <main><Top title="오늘의 데이트 뽑기" /><Picker ours={places.data as Place[]} bucket={(bucket.data as BucketRow[]).map(r => r.place.id)} groups={groups.data as Category[]} linked={couple?.status === 'active' && !!partner} today={today()} /></main>
}
