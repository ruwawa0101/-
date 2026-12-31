import { Head } from '@/components/Head'
import type { Metadata } from 'next'
import { answerPublish } from './actions'
import { ActionForm } from '@/components/ActionForm'
import { MapTabs } from '@/components/MapTabs'
import { MapView } from '@/components/MapView'
import { loadUs } from '@/lib/couple'
import { today } from '@/lib/dates'
import { loadKinds } from '@/lib/kinds-server'
import type { Place } from '@/lib/place'

export const metadata: Metadata = { title: '지도' }
export default async function MapPage({ searchParams }: { searchParams: Promise<{ id?: string; kind?: string; add?: string; find?: string; q?: string }> }) {
  const q = await searchParams, id = /^[0-9a-f-]{36}$/.test(String(q.id)) ? String(q.id) : ''
  const { db, uid, me, couple, partner, located } = await loadUs(id ? `/map?id=${id}` : '/map')
  const on = couple?.status === 'active' && !!partner, rep = on && couple.rep_id === uid
  const { data } = on ? await db.from('publish_requests').select('id, requested_by, places(name)').eq('couple_id', couple.id) : { data: [] }
  const asks = (data ?? []) as unknown as { id: string; requested_by: string; places: { name: string } | null }[]
  // 다른 화면에서 고른 장소. 저장과 방문 표시까지 맞추려고 우리 장소에서 먼저 찾는다.
  let first: Place | null = null
  if (id) {
    first = ((await db.rpc('our_places')).data as Place[] | null)?.find(p => p.id === id) ?? null
    if (!first) {
      const { data: p } = await db.from('places').select('id, name, category, address, lat, lng, link, starts_on, ends_on, is_public, status').eq('id', id).maybeSingle()
      if (p && p.status !== 'hidden') first = { ...p, closed: p.status === 'closed', ours: false, saved: false, visited_on: null, checked: false } as unknown as Place
    }
  }
  return (
    <main>
      <Head title="지도" />
      <MapTabs at="map" />
      {asks.map(a => <section className="note stack" key={a.id}>
        <p><b>{a.places?.name}</b> {rep ? '공개를 요청했어요.' : '대표자 승인을 기다리고 있어요.'}</p>
        <div className="row">
          {rep && <ActionForm action={answerPublish} label="승인"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="agree" value="yes" /></ActionForm>}
          <ActionForm action={answerPublish} label={rep ? '거절' : '요청 취소'} primary={false}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="agree" value="no" /></ActionForm>
        </div></section>)}
      <MapView key={`${id}${q.kind}${q.q}`} word={typeof q.q === 'string' ? q.q.slice(0, 60) : ''} first={first} kindAt={typeof q.kind === 'string' && (await loadKinds()).some(k => k.key === q.kind && k.shown) ? q.kind : ''} addAt={q.add === '1'} findAt={q.find === '1'} us={{ me, partner: on ? partner : null }} linked={on} rep={!!rep} located={located} today={today()} />
    </main>
  )
}
