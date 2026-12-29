import type { Metadata } from 'next'
import { Calendar } from '@/components/Calendar'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'
import { today, upcoming } from '@/lib/dates'
import type { Place } from '@/lib/place'

export const metadata: Metadata = { title: '캘린더' }
export default async function CalendarPage({ searchParams }: { searchParams: Promise<{ add?: string }> }) {
  const q = await searchParams, { db, me, partner, couple } = await loadUs('/calendar')
  const on = couple?.status === 'active' && partner
  const [events, courses, places, goals] = await Promise.all([
    couple ? db.from('anniversaries').select('id, title, on_date, yearly').eq('couple_id', couple.id).order('on_date') : { data: [], error: null },
    db.from('courses').select('id, title, on_date, done_on'), db.rpc('our_places'), db.rpc('our_goals')])
  if (events.error || courses.error || places.error) throw new Error('calendar')
  const visits = (places.data as Place[]).flatMap(p => p.visited_on ? [{ name: p.name, visited_on: p.visited_on }] : [])
  const now = today(), people = on ? [me, partner] : [me], since = couple?.since ?? null, wed = on ? couple.wed ?? null : null
  const plans = (courses.data ?? []).flatMap(c => c.on_date && !c.done_on ? [{ id: c.id, title: c.title, on_date: c.on_date }] : [])
  return (
    <main>
      <Top title={on ? '우리 캘린더' : '내 캘린더'} />
      <Calendar today={now} adding={q.add === '1'} next={upcoming({ since, wed, people, events: events.data ?? [], courses: plans, goals: goals.data ?? [] }, now)} linked={!!on} main={couple?.main_day ?? 'since'} source={{ since, wed, people, events: events.data ?? [], courses: courses.data ?? [], visits }} />
    </main>
  )
}
