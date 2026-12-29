import type { Metadata } from 'next'
import Link from 'next/link'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'
import { today } from '@/lib/dates'
import { findKind } from '@/lib/kinds'
import { loadKinds } from '@/lib/kinds-server'
import type { Place } from '@/lib/place'
import { stats } from '@/lib/recent'

export const metadata: Metadata = { title: '데이트 통계' }
const Bars = ({ rows, unit, max }: { rows: { name: string; n: number; color: string }[]; unit: string; max: number }) => (
  <div className="bars">{rows.map(r => <div key={r.name}><span>{r.name}</span><i style={{ width: `${r.n / (max || 1) * 100}%`, background: r.color }} /><b>{r.n}{unit}</b></div>)}</div>
)
export default async function Stats() {
  const { db, couple, partner } = await loadUs('/stats'), on = couple?.status === 'active' && !!partner
  const [places, courses, days, spots] = await Promise.all([db.rpc('our_places'), db.from('courses').select('done_on'), db.rpc('our_days'), db.rpc('our_spots')])
  if (places.error || courses.error) throw new Error('stats')
  const kinds = await loadKinds(), s = stats(places.data as Place[], courses.data ?? [], today(), (days.data ?? []) as string[])
  return (
    <main>
      <Top title={`${on ? '우리' : '내'} 데이트 통계`} />
      <Link className="btn go" href="/recap">이달의 {on ? '우리' : '나'} 카드 만들기</Link>
      {!s.days ? <section className="card"><p>다녀온 곳을 기록하면 통계가 채워져요.</p><Link className="btn go" href="/map">지도 보기</Link></section> : <>
        <div className="two">{[['데이트한 날', `${s.days}일`], ['활동한 곳', `${spots.data ?? s.been}곳`], ['이번 달', `${s.month}일`], [on ? '함께 짠 코스' : '내 코스', `${s.courses}개`]].map(([a, b]) => <div className="card" style={{ gap: 2 }} key={a}><span className="s">{a}</span><b className="big">{b}</b></div>)}</div>
        {s.kinds.length > 0 && <section className="card"><h2>어떤 데이트를 좋아할까?</h2><Bars unit="곳" max={s.kinds[0][1]} rows={s.kinds.map(([name, n]) => ({ name: findKind(kinds, name).label, n, color: findKind(kinds, name).color }))} /></section>}
        <section className="card"><h2>최근 6개월 데이트한 날</h2><Bars unit="일" max={Math.max(...s.months.map(m => m[1]))} rows={s.months.map(([name, n]) => ({ name, n, color: '#ee7f9d' }))} /></section>
        {s.town && <section className="card" style={{ gap: 2 }}><b>가장 자주 간 동네</b><p>{s.town[0]} · {s.town[1]}곳</p></section>}</>}
      <p className="s">통계는 {on ? '우리 둘만' : '나만'} 볼 수 있어요.</p>
    </main>
  )
}
