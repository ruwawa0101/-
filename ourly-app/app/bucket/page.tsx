import type { Metadata } from 'next'
import Link from 'next/link'
import { BucketView } from '@/components/BucketView'
import type { BucketRow, Category } from '@/lib/bucket'
import { loadUs } from '@/lib/couple'
import { today } from '@/lib/dates'

export const metadata: Metadata = { title: '버킷리스트' }
export default async function Bucket() {
  const { db, me, couple, partner } = await loadUs('/bucket')
  const on = couple?.status === 'active' && !!partner
  const [{ data, error }, cats] = await Promise.all([db.rpc('our_bucket'), db.rpc('our_bucket_categories')])
  if (error || cats.error) throw new Error('bucket')
  return (
    <main>
      <div className="row sp"><h1>{on ? '우리' : '내'} 버킷리스트</h1><Link className="btn" href="/">홈으로</Link></div>
      <BucketView rows={data as BucketRow[]} cats={cats.data as Category[]} us={{ me, partner: on ? partner : null }} today={today()} />
    </main>
  )
}
