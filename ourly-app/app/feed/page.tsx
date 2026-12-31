import { Head } from '@/components/Head'
import type { Metadata } from 'next'
import { FeedTabs } from '@/components/FeedTabs'
import { FeedView } from '@/components/FeedView'
import type { Todo } from '@/lib/bucket'
import { loadUs } from '@/lib/couple'
import { dayCount, today } from '@/lib/dates'
import { loadFaces, TEAM_COLS, type Team } from '@/lib/look'
import { PAGE, signPhotos, withThumbs, type Post } from '@/lib/feed'
import type { Place } from '@/lib/place'
import { ourPlans } from '@/lib/plan'

export const metadata: Metadata = { title: '피드' }
const isId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s)
export default async function Feed({ searchParams }: { searchParams: Promise<{ new?: string; place?: string; todo?: string; plan?: string; tab?: string; id?: string }> }) {
  const q = await searchParams, { db, uid, me, partner, couple } = await loadUs('/feed')
  const on = couple?.status === 'active' && !!partner, now = today(), which = q.tab === 'all' || q.tab === 'saved' || q.tab === 'follow' ? q.tab : 'us'
  const [{ data, error }, mine, spot, our, days, spots, look, jobs, feed, plans] = await Promise.all([db.rpc('our_places'), db.from('profiles').select('theme, ig, yt').eq('id', me.id).maybeSingle(), isId(q.place) ? db.from('places').select('id, name').eq('id', q.place).maybeSingle() : { data: null }, on ? db.from('couples').select(TEAM_COLS).eq('id', couple.id).maybeSingle() : { data: null }, db.rpc('our_days'), db.rpc('our_spots'), db.rpc('member', { who: uid }), isId(q.todo) ? db.rpc('our_todos') : { data: null }, db.rpc('feed', { which, before: null, size: PAGE, who: null }), isId(q.plan) ? ourPlans(db) : []])
  if (error) throw new Error('feed')
  const fans = look.data as { followers: number; followings: number; tier: number } | null, ours = data as Place[], plan = plans.find(p => p.id === q.plan), at = spot.data ?? plan?.place ?? null
  const posts = (feed.data ?? []) as Post[], team = our.data as Team | null, mineToo = which === 'us'
  const [urls, faces] = await Promise.all([signPhotos(db, [...posts.flatMap(p => [...withThumbs(p.photos), ...(p.team?.avatar ? [p.team.avatar] : [])]), ...(mineToo ? [team?.avatar, team?.cover].filter(x => typeof x === 'string') : [])], uid), loadFaces(db, [...posts.map(p => p.author), ...(mineToo ? [uid, ...(on ? [partner.id] : [])] : [])], uid)])
  const first = feed.error ? null : { posts, urls, faces }
  const job = ((jobs.data ?? []) as Todo[]).find(t => t.id === q.todo)
  return (
    <main>
      <Head title="피드" /><FeedTabs at="feed" />
      <FeedView us={{ me, partner: on ? partner : null }} rep={on && couple.rep_id === uid} ours={ours} days={couple?.since ? dayCount(couple.since, now) : null} spots={spots.data ?? ours.filter(p => p.visited_on).length} dates={((days.data ?? []) as string[]).length}
        theme={mine.data?.theme ?? 0} links={mine.data ? { ig: mine.data.ig, yt: mine.data.yt } : undefined} team={our.data as Team | null} fans={fans} today={now} fresh={q.new === '1'} at={at} text={job?.title ?? ''} plan={plan && { day: plan.day <= now ? plan.day : now, after: null }} which={which} first={first} open={isId(q.id) ? q.id : ''} />
    </main>
  )
}
