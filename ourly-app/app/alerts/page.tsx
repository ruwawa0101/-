import type { Metadata } from 'next'
import Link from 'next/link'
import { FollowButton } from '@/components/FollowButton'
import { SeeAlerts } from '@/components/SeeAlerts'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'
import { forAdmin, line, popupLine, type Alert } from '@/lib/alerts'
import { clock, ourPlans } from '@/lib/plan'
import { ago, today, upcoming } from '@/lib/dates'

export const metadata: Metadata = { title: '알림' }
export default async function Alerts() {
  const { db, me, partner, couple } = await loadUs('/alerts'), on = couple?.status === 'active' && partner, now = today()
  const [{ data, error }, events, plans, pops, goals, dates] = await Promise.all([db.rpc('alerts'), couple ? db.from('anniversaries').select('id, title, on_date, yearly').eq('couple_id', couple.id) : { data: [] }, db.from('courses').select('id, title, on_date').is('done_on', null).gte('on_date', now), db.rpc('ending_soon'), db.rpc('our_goals'), ourPlans(db)])
  if (error) throw new Error('alerts')
  const soon = upcoming({ since: couple?.since ?? null, wed: on ? couple.wed : null, people: on ? [me, partner] : [me], events: events.data ?? [], courses: (plans.data ?? []) as never, goals: goals.data ?? [], plans: dates }, now).filter(e => e.left <= 7), popups = (pops.data ?? []) as { id: string; name: string; left: number }[], all = (data as { list: Alert[] }).list, admin = all.filter(forAdmin), list = all.filter(a => !forAdmin(a))
  return (
    <main>
      <Top title="알림" /><SeeAlerts />
      {soon.length + popups.length > 0 && <section className="card"><h2>곧 다가와요</h2><ul className="list">{soon.map((e, i) => <li key={i}><span className="d">{e.left ? `D-${e.left}` : '오늘'}</span><Link className="x" href={e.course ? `/courses?id=${e.course}` : e.bucket ? `/bucket?id=${e.bucket}` : e.plan ? `/calendar?plan=${e.plan}` : '/calendar'}>{e.title}{e.at && ` · ${clock(e.at)}`}</Link></li>)}{popups.map(p => <li key={p.id}><span className="d">{p.left ? `D-${p.left}` : '오늘'}</span><Link className="x" href={`/map?id=${p.id}`}>{popupLine(p)}</Link></li>)}</ul></section>}
      {admin.length > 0 && <section className="card"><div className="row sp"><h2>운영자 알림</h2><Link className="link" href="/admin">운영자 화면 ›</Link></div><ul className="menu news">{admin.map((a, i) => { const [text, href] = line(a); return <li key={i}><Link href={href} className={a.fresh ? 'fresh' : ''}><span>{text}<br /><small className="s">{ago(a.at)}</small></span></Link></li> })}</ul><p className="s">운영자에게만 보여요.</p></section>}
      <section className="card"><h2>새 소식</h2>{list.length ? <ul className="menu news">{list.map((a, i) => { const [text, href] = line(a); return <li key={i} className={a.kind === 'follow' ? 'fb' : undefined}><Link href={href} className={a.fresh ? 'fresh' : ''}><span>{text}<br /><small className="s">{ago(a.at)}</small></span></Link>{a.kind === 'follow' && a.ref && <FollowButton who={a.ref} first={a.title === 'on'} back />}</li> })}</ul> : <p className="s">아직 새 소식이 없어요.</p>}</section>
      <p className="s">최근 30일 소식이 보여요. 앱을 꺼도 알림을 받으려면 <Link href="/settings#push">마이에서 휴대폰 알림</Link>을 켜주세요.</p>
    </main>
  )
}
