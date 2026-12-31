import { Head } from '@/components/Head'
import type { Metadata } from 'next'
import { MemoView } from '@/components/MemoView'
import { loadUs } from '@/lib/couple'
import type { Memo } from '@/lib/memo'

export const metadata: Metadata = { title: '메모장' }
export default async function MemoPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  const q = await searchParams, { db, partner, couple } = await loadUs('/memo'), on = couple?.status === 'active' && !!partner
  const { data, error } = await db.rpc('our_memos')
  return <main><Head title={`${on ? '우리' : '내'} 메모장`} />{error ? <p className="s">메모장을 준비하고 있어요. 조금 뒤에 다시 와주세요.</p> : <MemoView first={data as Memo[]} linked={on} fresh={q.new === '1'} />}</main>
}
