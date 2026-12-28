import type { Metadata } from 'next'
import Link from 'next/link'
import { SeeAlerts } from '@/components/SeeAlerts'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'
import { ago, today, upcoming } from '@/lib/dates'

export const metadata: Metadata = { title: '알림' }
type Alert = { kind: string; at: string; who: string | null; n: number; ref: string | null; title: string | null; fresh: boolean }
const line = (a: Alert): [string, string] => ({
  like: [`${a.who}님${a.n > 1 ? ` 외 ${a.n - 1}명` : ''}이 내 글을 좋아해요`, `/feed?id=${a.ref}`], comment: [`${a.who}님이 댓글을 남겼어요: ${a.title}`, `/feed?id=${a.ref}`], follow: [`${a.who}님이 나를 팔로우해요`, `/member?id=${a.ref}`],
  wait: [`${a.who}님의 글이 공개 승인을 기다려요`, `/feed?id=${a.ref}`], wait_review: [`${a.who}님이 쓴 '${a.title}' 후기가 공개 승인을 기다려요`, `/map?id=${a.ref}`], partner_post: [`${a.who}님이 새 사진을 올렸어요${a.title ? `: ${a.title}` : ''}`, `/feed?id=${a.ref}`],
  place_ok: [`요청한 '${a.title}'이(가) 지도에 추가됐어요`, a.ref ? `/map?id=${a.ref}` : '/map'], place_no: [`요청한 '${a.title}'을(를) 추가하지 못했어요`, '/map?add=1'], place_ask: [`${a.who}님이 장소 추가를 요청했어요: ${a.title}`, '/admin'],
  inquiry: [`${a.who}님이 문의를 보냈어요: ${a.title}`, `/member?id=${a.ref}&tab=ask`], inquiry_reply: [`${a.who}에서 답장이 왔어요: ${a.title}`, `/member?id=${a.ref}&tab=ask`],
  bucket: [`${a.who}님이 '${a.title}' 버킷 후기를 남겼어요`, `/map?id=${a.ref}`], rep: [`${a.who}님이 대표자를 바꾸자고 했어요`, '/settings'], won: [`${a.title} 점령에 성공했어요!`, '/territory'], lost: [`다른 회원이 ${a.title}의 새 주인이 됐어요`, '/territory'],
} as Record<string, [string, string]>)[a.kind] ?? ['새 소식이 있어요', '/']
export default async function Alerts() {
  const { db, me, partner, couple } = await loadUs('/alerts'), on = couple?.status === 'active' && partner, now = today()
  const [{ data, error }, events, plans] = await Promise.all([db.rpc('alerts'), couple ? db.from('anniversaries').select('id, title, on_date, yearly').eq('couple_id', couple.id) : { data: [] }, db.from('courses').select('id, title, on_date').is('done_on', null).gte('on_date', now)])
  if (error) throw new Error('alerts')
  const soon = upcoming({ since: couple?.since ?? null, people: on ? [me, partner] : [me], events: events.data ?? [], courses: (plans.data ?? []) as never }, now).filter(e => e.left <= 7), list = (data as { list: Alert[] }).list
  return (
    <main>
      <Top title="알림" /><SeeAlerts />
      {soon.length > 0 && <section className="card"><h2>곧 다가와요</h2><ul className="list">{soon.map((e, i) => <li key={i}><span className="d">{e.left ? `D-${e.left}` : '오늘'}</span><Link className="x" href={e.course ? `/courses?id=${e.course}` : '/calendar'}>{e.title}</Link></li>)}</ul></section>}
      <section className="card"><h2>새 소식</h2>{list.length ? <ul className="menu news">{list.map((a, i) => { const [text, href] = line(a); return <li key={i}><Link href={href} className={a.fresh ? 'fresh' : ''}><span>{text}<br /><small className="s">{ago(a.at)}</small></span></Link></li> })}</ul> : <p className="s">아직 새 소식이 없어요.</p>}</section>
      <p className="s">최근 30일 소식이 보여요. 휴대폰 잠금화면 알림은 앱스토어에 앱을 올릴 때 넣을 예정이에요.</p>
    </main>
  )
}
