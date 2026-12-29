import type { Metadata } from 'next'
import { GradeView, type Reach } from '@/components/GradeView'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'
import type { Grade } from '@/lib/grade'

export const metadata: Metadata = { title: '등급과 체험권' }
export default async function GradePage() {
  const { db, couple, partner } = await loadUs('/grade'), { data, error } = await db.rpc('my_perks')
  if (error) throw new Error('grade')
  const g = data as Grade, reach = g.perks.find(p => p.key === 'stat')?.ok ? await db.rpc('my_reach') : null
  return <main><Top title="등급과 체험권" back="/settings" /><GradeView key={`${g.tier}${g.until}${g.request?.id}${g.request?.status}`} g={g} reach={(reach?.data ?? null) as Reach | null} linked={couple?.status === 'active' && !!partner} /></main>
}
