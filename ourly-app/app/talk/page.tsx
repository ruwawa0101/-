import { Head } from '@/components/Head'
import type { Metadata } from 'next'
import { FeedTabs } from '@/components/FeedTabs'
import { TalkView } from '@/components/TalkView'
import { loadUs } from '@/lib/couple'
import { TALK_PAGE, type Talk } from '@/lib/talk'

export const metadata: Metadata = { title: '커뮤니티' }
export default async function TalkPage({ searchParams }: { searchParams: Promise<{ id?: string; new?: string }> }) {
  const q = await searchParams, { db } = await loadUs('/talk'), id = typeof q.id === 'string' && /^[0-9a-f-]{36}$/.test(q.id) ? q.id : ''
  const [list, one] = await Promise.all([db.rpc('talks', { size: TALK_PAGE }), id ? db.rpc('talks', { one: id }) : { data: null }])
  return <main><Head title="커뮤니티" /><FeedTabs at="talk" />{list.error ? <p className="s">커뮤니티를 준비하고 있어요. 조금 뒤에 다시 와주세요.</p> : <TalkView first={list.data as Talk[]} one={(one.data as Talk[] | null)?.[0] ?? null} fresh={q.new === '1'} />}</main>
}
