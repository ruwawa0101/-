import type { Metadata } from 'next'
import { FeedView } from '@/components/FeedView'
import { loadUs } from '@/lib/couple'
import { dayCount, today } from '@/lib/dates'
import type { Place } from '@/lib/place'

export const metadata: Metadata = { title: '피드' }
const isId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s)
export default async function Feed({ searchParams }: { searchParams: Promise<{ new?: string; place?: string; tab?: string; id?: string }> }) {
  const q = await searchParams, { db, uid, me, partner, couple } = await loadUs('/feed')
  const on = couple?.status === 'active' && !!partner, now = today()
  const [{ data, error }, mine, spot] = await Promise.all([db.rpc('our_places'), db.from('profiles').select('theme').eq('id', me.id).maybeSingle(), isId(q.place) ? db.from('places').select('id, name').eq('id', q.place).maybeSingle() : { data: null }])
  if (error) throw new Error('feed')
  const ours = data as Place[], at = spot.data
  return (
    <main>
      <h1>피드</h1>
      <FeedView us={{ me, partner: on ? partner : null }} rep={on && couple.rep_id === uid} ours={ours} days={couple?.since ? dayCount(couple.since, now) : null} dates={new Set(ours.map(p => p.visited_on).filter(Boolean)).size}
        theme={mine.data?.theme ?? 0} today={now} fresh={q.new === '1'} at={at} which={q.tab === 'all' || q.tab === 'follow' ? q.tab : 'us'} open={isId(q.id) ? q.id : ''} />
    </main>
  )
}
