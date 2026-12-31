import { Head } from '@/components/Head'
import type { Metadata } from 'next'
import { CourseView } from '@/components/CourseView'
import { MapTabs } from '@/components/MapTabs'
import { loadUs } from '@/lib/couple'
import type { Course } from '@/lib/course'
import { today } from '@/lib/dates'
import type { Place } from '@/lib/place'

export const metadata: Metadata = { title: '코스' }
export default async function Courses({ searchParams }: { searchParams: Promise<{ id?: string; add?: string; new?: string; pub?: string }> }) {
  const q = await searchParams, add = /^[0-9a-f-]{36}$/.test(String(q.add)) ? String(q.add) : ''
  const { db, couple, partner } = await loadUs(add ? `/courses?add=${add}` : '/courses')
  const { data, error } = await db.rpc('our_courses')
  if (error) throw new Error('courses')
  // 볼 수 있는 장소만 나온다. 저장 표시는 코스 화면에서 쓰지 않는다.
  const { data: extra } = add ? await db.from('places').select('id, name, category, address, lat, lng, link, starts_on, ends_on, is_public, status').eq('id', add).maybeSingle() : { data: null }
  const adding = extra && extra.status !== 'hidden' ? { ...extra, closed: extra.status === 'closed', ours: false, saved: false, visited_on: null, checked: false } as unknown as Place : null
  return (
    <main>
      <Head title="지도" />
      <MapTabs at="courses" />
      <CourseView fresh={q.new === '1'} courses={data as Course[]} pub={/^[0-9a-f-]{36}$/.test(String(q.pub)) ? String(q.pub) : ''} open={typeof q.id === 'string' ? q.id : ''} adding={adding} linked={couple?.status === 'active' && !!partner} today={today()} />
    </main>
  )
}
