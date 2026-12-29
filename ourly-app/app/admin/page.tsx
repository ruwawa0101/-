import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { AdminErrors } from '@/components/AdminErrors'
import { AdminGrades } from '@/components/AdminGrades'
import { AdminHome, AdminLog } from '@/components/AdminHome'
import { AdminMembers } from '@/components/AdminMembers'
import { AdminNotices } from '@/components/AdminNotices'
import { AdminPlaces } from '@/components/AdminPlaces'
import { AdminPoints } from '@/components/AdminPoints'
import { AdminReports } from '@/components/AdminReports'
import { KindEditor } from '@/components/KindEditor'
import { PlaceRequests } from '@/components/PlaceRequests'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'

export const metadata: Metadata = { title: '운영자 화면' }
const TABS = [['home', '한눈에'], ['reports', '신고함'], ['places', '장소 신고'], ['asks', '장소 요청'], ['members', '회원'], ['grades', '등급·체험권'], ['points', '점령 점수'], ['notices', '공지·요청'], ['kinds', '카테고리'], ['errors', '오류'], ['log', '처리 기록']] as const
export default async function Admin({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const q = (await searchParams).tab, tab = TABS.find(([k]) => k === q)?.[0] ?? 'home', { db } = await loadUs('/admin'), { data } = await db.rpc('am_admin')
  if (data !== true) notFound()
  const { data: counts } = await db.rpc('admin_counts'), n = (counts ?? {}) as Record<string, number>, left: Record<string, number> = { ...n, notices: n.feedback }
  return <main><Top title="운영자 화면" back="/settings" /><nav className="row atabs" aria-label="운영자 메뉴">{TABS.map(([k, name]) => <Link key={k} className="btn" href={`/admin?tab=${k}`} replace aria-current={tab === k ? 'page' : undefined}>{name}{left[k] > 0 && ` ${left[k]}`}</Link>)}</nav>
    {tab === 'home' ? <AdminHome /> : tab === 'log' ? <AdminLog /> : tab === 'errors' ? <AdminErrors /> : tab === 'reports' ? <AdminReports /> : tab === 'places' ? <AdminPlaces /> : tab === 'asks' ? <PlaceRequests /> : tab === 'members' ? <AdminMembers /> : tab === 'grades' ? <AdminGrades /> : tab === 'points' ? <AdminPoints /> : tab === 'notices' ? <AdminNotices /> : <KindEditor />}</main>
}
