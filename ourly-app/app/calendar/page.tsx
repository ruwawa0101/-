import { Head } from '@/components/Head'
import type { Metadata } from 'next'
import { Calendar } from '@/components/Calendar'
import { loadUs } from '@/lib/couple'
import { today, upcoming } from '@/lib/dates'
import type { Place } from '@/lib/place'
import type { Trip } from '@/lib/trip'
import { ourPlans, withSpots, type Share } from '@/lib/plan'

export const metadata: Metadata = { title: '캘린더' }
const isId = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f-]{36}$/.test(s)
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ add?: string; plan?: string; day?: string; place?: string; trip?: string }> }) {
  const q = await searchParams, { db, me, partner, couple } = await loadUs('/calendar')
  const on = couple?.status === 'active' && partner
  const [events, courses, places, goals, dates, spot, shares, away] = await Promise.all([
    couple ? db.from('anniversaries').select('id, title, on_date, yearly').eq('couple_id', couple.id).order('on_date') : { data: [], error: null },
    db.from('courses').select('id, title, on_date, done_on'), db.rpc('our_places'), db.rpc('our_goals'), ourPlans(db).then(l => withSpots(db, l)), isId(q.place) ? db.from('places').select('id, name').eq('id', q.place).maybeSingle() : { data: null }, db.rpc('our_shares'), db.rpc('our_trips')])
  if (events.error || courses.error || places.error) throw new Error('calendar')
  const visits = (places.data as Place[]).flatMap(p => p.visited_on ? [{ name: p.name, visited_on: p.visited_on }] : [])
  const now = today(), people = on ? [me, partner] : [me], since = couple?.since ?? null, wed = on ? couple.wed ?? null : null
  const plans = (courses.data ?? []).flatMap(c => c.on_date && !c.done_on ? [{ id: c.id, title: c.title, on_date: c.on_date }] : [])
  const trips = (away.data ?? []) as Trip[]
  return (
    <main>
      <Head title={on ? '우리 캘린더' : '내 캘린더'} />
      <Calendar trips={trips} uid={me.id} today={now} adding={q.add === '1' || !!spot.data} focus={dates.find(p => p.id === q.plan)?.day ?? (trips.find(t => t.id === q.trip)?.start ?? (typeof q.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(q.day) ? q.day : undefined))} rep={!on || couple.rep_id === me.id} shares={(shares.data ?? []) as Share[]} at={spot.data} ours={(places.data as Place[]).filter(p => !p.closed).map(p => ({ id: p.id, name: p.name }))} next={upcoming({ since, wed, people, events: events.data ?? [], courses: plans, goals: goals.data ?? [], plans: dates, trips }, now)} linked={!!on} main={couple?.main_day ?? 'since'} source={{ since, wed, people, events: events.data ?? [], courses: courses.data ?? [], visits, plans: dates }} />
    </main>
  )
}
