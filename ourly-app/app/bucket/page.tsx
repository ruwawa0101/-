import { Head } from '@/components/Head'
import type { Metadata } from 'next'
import { BucketView, type BucketTab } from '@/components/BucketView'
import type { BucketRow, Category, Goal, Todo } from '@/lib/bucket'
import { loadUs } from '@/lib/couple'
import { today } from '@/lib/dates'

export const metadata: Metadata = { title: '버킷리스트' }
export default async function Bucket({ searchParams }: { searchParams: Promise<{ tab?: string; id?: string }> }) {
  const { tab, id } = await searchParams, { db, me, couple, partner } = await loadUs('/bucket'), on = couple?.status === 'active' && !!partner
  const [rows, cats, todos, goals] = await Promise.all([db.rpc('our_bucket'), db.rpc('our_bucket_categories'), db.rpc('our_todos'), db.rpc('our_goals')])
  if (rows.error || cats.error || todos.error) throw new Error('bucket')
  return (
    <main>
      <Head title={`${on ? '우리' : '내'} 버킷리스트`} />
      <BucketView rows={rows.data as BucketRow[]} todos={todos.data as Todo[]} cats={cats.data as Category[]} goals={(goals.data ?? []) as Goal[]} us={{ me, partner: on ? partner : null }} today={today()} first={(['place', 'todo', 'add'].includes(tab ?? '') ? tab : 'all') as BucketTab} open={typeof id === 'string' ? id : ''} />
    </main>
  )
}
