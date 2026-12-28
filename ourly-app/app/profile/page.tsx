import type { Metadata } from 'next'
import Link from 'next/link'
import { LookForm } from '@/components/LookForm'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'
import { signPhotos } from '@/lib/feed'
import type { Look } from '@/lib/look'

export const metadata: Metadata = { title: '프로필 꾸미기' }
export default async function ProfilePage() {
  const { db, me } = await loadUs('/profile'), { data, error } = await db.from('profiles').select('avatar, cover, bio, frame, theme, flag, look_hidden').eq('id', me.id).maybeSingle()
  if (error || !data) throw new Error('profile')
  const look = data as Look & { look_hidden: boolean }, urls = await signPhotos(db, [look.avatar, look.cover].filter(p => p !== null))
  return (
    <main>
      <Top title="프로필 꾸미기" back="/settings" />
      {look.look_hidden && <p className="note">신고가 들어와 사진과 소개를 다른 회원에게 보이지 않게 가렸어요. 운영팀이 확인하고 있어요.</p>}
      <LookForm me={me} look={look} urls={urls} />
      <Link className="btn" href="/onboarding?next=/profile">이름, 생일, 캐릭터 바꾸기</Link>
    </main>
  )
}
