import type { Metadata } from 'next'
import Link from 'next/link'
import { Asks, type Ask } from '@/components/Asks'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'
import { ago } from '@/lib/dates'
import { FAQ } from '@/lib/faq'

export const metadata: Metadata = { title: '공지와 요청' }
type Notice = { id: string; title: string; body: string; pinned: boolean; created_at: string }
export default async function Help({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab, ask = tab === 'ask', faq = tab === 'faq', { db } = await loadUs('/help'), { data, error } = await db.rpc(ask ? 'feedback_list' : 'notice_list')
  if (error) throw new Error('help')
  const list = data as Notice[]
  return (
    <main><Top title="공지와 요청" back="/settings" />
      <nav className="tabs" aria-label="공지와 요청"><Link href="/help" replace aria-current={ask || faq ? undefined : 'page'}>공지</Link><Link href="/help?tab=faq" replace aria-current={faq ? 'page' : undefined}>자주 묻는 질문</Link><Link href="/help?tab=ask" replace aria-current={ask ? 'page' : undefined}>개발자에게 요청</Link></nav>
      {faq ? <>{FAQ.map(([a, b]) => <details key={a} className="card"><summary>{a}</summary><p style={{ marginTop: 10 }}>{b}</p></details>)}<p className="s">찾는 답이 없으면 &lsquo;개발자에게 요청&rsquo;에 남겨주세요.</p></> : ask ? <Asks first={data as Ask[]} /> : list.length ? list.map((n, i) => <details key={n.id} className="card" open={!i}><summary>{n.pinned && <span className="tag">중요</span>} {n.title} <span className="s">{ago(n.created_at)}</span></summary><p style={{ whiteSpace: 'pre-wrap', marginTop: 10 }}>{n.body}</p></details>) : <p className="s" style={{ textAlign: 'center' }}>아직 공지가 없어요.</p>}
    </main>
  )
}
