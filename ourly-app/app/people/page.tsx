import type { Metadata } from 'next'
import { People } from '@/components/People'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'

export const metadata: Metadata = { title: '회원 찾기' }
export default async function PeoplePage() {
  await loadUs('/people')
  return <main><Top title="회원 찾기" /><People /></main>
}
