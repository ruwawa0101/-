import type { Metadata } from 'next'
import { FeedView } from '@/components/FeedView'
import { loadUs } from '@/lib/couple'
import { dayCount, today } from '@/lib/dates'
import { TEAM_COLS, type Team } from '@/lib/look'
import type { Place } from '@/lib/place'

export const metadata: Metadata = { title: '피드' }
const isId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s)
export default async function Feed({ searchParams }: { searchParams: Promise<{ new?: string; place?: string; tab?: string; id?: string }> }) {
  const q = await searchParams, { db, uid, me, partner, couple } = await loadUs('/feed')
  const on = couple?.status === 'active' && !!partner, now = today()
  const [{ data, error }, mine, spot, our, days] = await Promise.all([db.rpc('our_places'), db.from('profiles').select('theme, ig, yt').eq('id', me.id).maybeSingle(), isId(q.place) ? db.from('places').select('id, name').eq('id', q.place).maybeSingle() : { data: null }, on ? db.from('couples').select(TEAM_COLS).eq('id', couple.id).maybeSingle() : { data: null }, db.rpc('our_days')])
  if (error) throw new Error('feed')
  const ours = data as Place[], at = spot.data
  return (
    <main>
      <h1>피드</h1>
      <FeedView us={{ me, partner: on ? partner : null }} rep={on && couple.rep_id === uid} ours={ours} days={couple?.since ? dayCount(couple.since, now) : null} dates={((days.data ?? []) as string[]).length}
        theme={mine.data?.theme ?? 0} links={mine.data ? { ig: mine.data.ig, yt: mine.data.yt } : undefined} team={our.data as Team | null} today={now} fresh={q.new === '1'} at={at} which={q.tab === 'all' || q.tab === 'follow' ? q.tab : 'us'} open={isId(q.id) ? q.id : ''} />
    </main>
  )
}
