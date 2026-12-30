import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AdminErrors } from '@/components/AdminErrors'
import { AdminGrades } from '@/components/AdminGrades'
import { AdminHome, AdminLog, PushKeys } from '@/components/AdminHome'
import { AdminMembers } from '@/components/AdminMembers'
import { AdminNotices } from '@/components/AdminNotices'
import { AdminPeople, type Which } from '@/components/AdminPeople'
import { AdminPlaces } from '@/components/AdminPlaces'
import { AdminPoints } from '@/components/AdminPoints'
import { AdminReports } from '@/components/AdminReports'
import { KindEditor } from '@/components/KindEditor'
import { PlaceRequests } from '@/components/PlaceRequests'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'

export const metadata: Metadata = { title: '운영자 화면' }
/** [열쇠, 이름, 설명]. 처음에는 목록만 보이고, 누르면 그 화면이 열린다. */
const GROUPS = [
  ['확인할 것', [['reports', '신고함', '신고된 글, 댓글, 프로필'], ['places', '장소 신고', '닫은 곳, 겹치는 곳, 팝업 날짜'], ['asks', '장소 요청', '회원이 추가해달라고 한 곳'], ['notices', '공지와 요청', '공지 쓰기, 회원 요청에 답하기'], ['errors', '오류', '앱에서 생긴 문제']]],
  ['회원', [['people', '회원과 커플 명단', '닉네임, 가입한 때, 누구와 연결했는지'], ['members', '회원 찾기', '이름이나 코드로 찾기, 정지'], ['grades', '등급과 체험권', '심사, 체험권, 기능 잠금'], ['points', '점령 점수', '점수 확인, 빼기']]],
  ['앱', [['home', '한눈에 보기', '회원 수, 글 수, 저장 공간'], ['push', '휴대폰 알림', '알림 보낼 준비, 켠 회원 수'], ['kinds', '장소 카테고리', '이름, 그림, 색, 순서'], ['log', '처리 기록', '운영자가 한 일']]],
] as const
const TABS = GROUPS.flatMap(([, l]) => [...l])
export default async function Admin({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string; which?: string }> }) {
  const { tab: q, q: find, which } = await searchParams, now = TABS.find(([k]) => k === q), tab = now?.[0], { db } = await loadUs('/admin'), { data } = await db.rpc('am_admin')
  if (data !== true) notFound()
  if (!now) {
    const { data: counts } = await db.rpc('admin_counts'), n = (counts ?? {}) as Record<string, number>, left: Record<string, number> = { ...n, notices: n.feedback }
    return <main><Top title="운영자 화면" back="/settings" />
      {GROUPS.map(([title, list]) => <section key={title} className="card amenu"><h2>{title}</h2><ul>{list.map(([k, name, note]) => <li key={k}><Link href={`/admin?tab=${k}`}><span className="x"><b>{name}</b><span className="s">{note}</span></span>{left[k] > 0 && <span className="cnt" aria-label={`확인할 것 ${left[k]}개`}>{left[k]}</span>}<span aria-hidden="true">›</span></Link></li>)}</ul></section>)}</main>
  }
  return <main><Top title={now[1]} back="/admin" />
    {tab === 'home' ? <AdminHome /> : tab === 'push' ? <PushKeys /> : tab === 'log' ? <AdminLog /> : tab === 'errors' ? <AdminErrors /> : tab === 'reports' ? <AdminReports /> : tab === 'places' ? <AdminPlaces /> : tab === 'asks' ? <PlaceRequests /> : tab === 'people' ? <AdminPeople first={(['all', 'couples', 'us', 'solo'].includes(which ?? '') ? which : 'all') as Which} /> : tab === 'members' ? <AdminMembers first={(find ?? '').slice(0, 30)} /> : tab === 'grades' ? <AdminGrades /> : tab === 'points' ? <AdminPoints /> : tab === 'notices' ? <AdminNotices /> : <KindEditor />}</main>
}
