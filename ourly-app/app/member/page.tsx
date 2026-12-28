import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { CharacterImage } from '@/components/CharacterImage'
import { FeedView } from '@/components/FeedView'
import { FollowButton } from '@/components/FollowButton'
import { Top } from '@/components/Top'
import { loadUs } from '@/lib/couple'
import { today } from '@/lib/dates'

export const metadata: Metadata = { title: '회원 프로필' }
type Member = { id: string; nickname: string; character_key: string; ours: boolean; mine: boolean; following: boolean; followers: number; followings: number; posts: number }
export default async function MemberPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) redirect('/feed')
  const { db, me } = await loadUs('/feed'), { data } = await db.rpc('member', { who: id }), m = data as Member | null
  if (!m) return <main><Top title="회원 프로필" back="/feed?tab=all" /><p className="s">지금은 볼 수 없는 회원이에요.</p></main>
  return (
    <main>
      <Top title="회원 프로필" back="/feed?tab=all" />
      <section className="card prof"><div className="row" style={{ flexWrap: 'nowrap' }}><span className="ava big2"><CharacterImage value={m.character_key} /></span><h2 style={{ flex: 1 }}>{m.nickname}</h2>{!m.ours && <FollowButton who={m.id} first={m.following} />}</div>
        <div className="counts"><span><b>{m.posts}</b>공개 글</span><span><b>{m.followers}</b>팔로워</span><span><b>{m.followings}</b>팔로잉</span></div></section>
      <FeedView us={{ me, partner: null }} rep={false} ours={[]} days={null} dates={0} today={today()} fresh={false} at={null} which="member" who={m.id} open="" />
    </main>
  )
}
