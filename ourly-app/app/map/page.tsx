import type { Metadata } from 'next'
import Link from 'next/link'
import { answerPublish } from './actions'
import { ActionForm } from '@/components/ActionForm'
import { MapTabs } from '@/components/MapTabs'
import { MapView } from '@/components/MapView'
import { loadUs } from '@/lib/couple'
import { today } from '@/lib/dates'

export const metadata: Metadata = { title: '지도' }
export default async function MapPage() {
  const { db, uid, me, couple, partner } = await loadUs('/map')
  const on = couple?.status === 'active' && !!partner, rep = on && couple.rep_id === uid
  const { data } = on ? await db.from('publish_requests').select('id, requested_by, places(name)').eq('couple_id', couple.id) : { data: [] }
  const asks = (data ?? []) as unknown as { id: string; requested_by: string; places: { name: string } | null }[]
  return (
    <main>
      <div className="row sp"><h1>지도</h1><Link className="btn" href="/">홈으로</Link></div>
      <MapTabs at="map" />
      {asks.map(a => <section className="note stack" key={a.id}>
        <p><b>{a.places?.name}</b> {rep ? '공개를 요청했어요.' : '대표자 승인을 기다리고 있어요.'}</p>
        <div className="row">
          {rep && <ActionForm action={answerPublish} label="승인"><input type="hidden" name="id" value={a.id} /><input type="hidden" name="agree" value="yes" /></ActionForm>}
          <ActionForm action={answerPublish} label={rep ? '거절' : '요청 취소'} primary={false}><input type="hidden" name="id" value={a.id} /><input type="hidden" name="agree" value="no" /></ActionForm>
        </div></section>)}
      <MapView us={{ me, partner: on ? partner : null }} linked={on} today={today()} />
    </main>
  )
}
