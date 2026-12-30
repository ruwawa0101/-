import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { Avatar } from '@/components/Avatar'
import { Badge } from '@/components/Badge'
import { Channels } from '@/components/Channels'
import { MemberMap } from '@/components/MemberMap'
import type { About } from '@/lib/about'
import { FeedView } from '@/components/FeedView'
import { Inquiries } from '@/components/Inquiries'
import { FollowButton } from '@/components/FollowButton'
import { ProfileFlag } from '@/components/ProfileFlag'
import { Top } from '@/components/Top'
import { TIERS } from '@/lib/grade'
import { loadUs } from '@/lib/couple'
import { today } from '@/lib/dates'
import { signPhotos } from '@/lib/feed'
import { THEMES, type Team } from '@/lib/look'

export const metadata: Metadata = { title: '회원 프로필' }
type Member = { id: string; nickname: string; character_key: string; ours: boolean; mine: boolean; following: boolean; followers: number; followings: number; posts: number; bio: string; avatar: string | null; cover: string | null; frame: number; theme: number; tier: number; follows_me: boolean; about: About | null; map: boolean; closed: boolean; private?: boolean; ig: string; yt: string; team: Team | null }
export default async function MemberPage({ searchParams }: { searchParams: Promise<{ id?: string; from?: string; tab?: string }> }) {
  const { id, from, tab } = await searchParams, back = from === 'territory' ? '/territory' : '/feed?tab=all'
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/.test(id)) redirect('/feed')
  const { db, me } = await loadUs('/feed'), { data } = await db.rpc('member', { who: id }), m = data as Member | null
  if (!m) return <main><Top title="회원 프로필" back={back} /><p className="s">지금은 볼 수 없는 회원이에요.</p></main>
  const v = m.team ?? { ...m, name: m.nickname } // 우리 이름으로 활동하면 우리 프로필을 보여준다
  const urls = await signPhotos(db, [v.avatar, v.cover].filter(p => p !== null), me.id)
  return (
    <main>
      <Top title={m.mine ? '다른 회원에게 보이는 화면' : '회원 프로필'} back={m.mine && from !== 'territory' ? '/feed' : back} />
      <section className="card look"><div className="cover" style={{ background: THEMES[v.theme][1] }}>{v.cover && urls[v.cover] && <img src={urls[v.cover]} alt="" />}</div>
        <Avatar big value={m.character_key} face={{ url: v.avatar ? urls[v.avatar] ?? '' : '', frame: v.frame }} /><h2>{v.name} <Badge n={m.tier} size={24} />{m.private && <span className="tag">비공개 계정</span>}</h2>{m.tier > 0 && <p className="s">{TIERS[m.tier]}</p>}{v.bio && <p>{v.bio}</p>}{m.about?.shown && (m.about.types.length > 0 || m.about.towns.length > 0) && <p className="row" style={{ justifyContent: 'center' }}>{[...m.about.types, ...m.about.towns].map(t => <span key={t} className="tag">{t}</span>)}</p>}<Channels ig={v.ig} yt={v.yt} />{m.mine ? <Link className="btn" href="/profile">프로필 꾸미기</Link> : !m.ours && <FollowButton back={m.follows_me} who={m.id} first={m.following} />}
        <div className="counts"><span><b>{m.closed ? '–' : m.posts}</b>공개 글</span><span><b>{m.followers}</b>팔로워</span><span><b>{m.followings}</b>팔로잉</span></div>{!m.ours && <ProfileFlag who={m.id} />}</section>
      {(m.team || m.map) && <nav className="tabs" aria-label="프로필"><Link href={`/member?id=${m.id}`} replace scroll={false} aria-current={tab === 'ask' || tab === 'map' ? undefined : 'page'}>글</Link>{m.map && <Link href={`/member?id=${m.id}&tab=map`} replace scroll={false} aria-current={tab === 'map' ? 'page' : undefined}>지도</Link>}{m.team && <Link href={`/member?id=${m.id}&tab=ask`} replace scroll={false} aria-current={tab === 'ask' ? 'page' : undefined}>문의</Link>}</nav>}
      {m.team && tab === 'ask' ? <Inquiries key={m.id} who={m.id} name={m.team.name} ours={m.ours} open={!!m.team.ask} /> : m.map && tab === 'map' ? <MemberMap who={m.id} name={v.name} /> : m.closed && m.private ? <section className="card" style={{ textAlign: 'center' }}><h2>비공개 계정이에요</h2><p className="s">{m.following ? '팔로우했어요. 상대방도 나를 팔로우하면 글을 볼 수 있어요.' : m.follows_me ? '이 회원이 나를 팔로우하고 있어요. 맞팔로우하면 바로 볼 수 있어요.' : '서로 팔로우한 회원만 글을 볼 수 있어요.'}</p></section> : m.closed ? <p className="s" style={{ textAlign: 'center' }}>이 회원은 글을 {m.following ? '공개하지 않아요' : '팔로워에게만 보여주거나 공개하지 않아요'}.</p> : <FeedView us={{ me, partner: null }} rep={false} ours={[]} days={null} dates={0} today={today()} fresh={false} at={null} which="member" who={m.id} open="" />}
    </main>
  )
}
