import type { Metadata } from 'next'
import Link from 'next/link'
import { AboutBox, MarkBox } from '@/components/AboutBox'
import { LookForm } from '@/components/LookForm'
import { Top } from '@/components/Top'
import type { Grade } from '@/lib/grade'
import { loadUs } from '@/lib/couple'
import { signPhotos } from '@/lib/feed'
import { TEAM_COLS, type Links, type Look, type Team } from '@/lib/look'

export const metadata: Metadata = { title: '프로필 꾸미기' }
export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ me?: string }> }) {
  const q = await searchParams, { db, me, partner, couple } = await loadUs('/profile'), on = couple?.status === 'active' && !!partner, ours = on && q.me !== '1'
  const [mine, team, perks] = await Promise.all([db.from('profiles').select('avatar, cover, bio, frame, theme, flag, look_hidden, ig, yt').eq('id', me.id).maybeSingle(), ours ? db.from('couples').select(TEAM_COLS).eq('id', couple.id).maybeSingle() : { data: null, error: null }, db.rpc('my_perks')])
  if (mine.error || !mine.data || team.error || (ours && !team.data)) throw new Error('profile')
  const own = mine.data as Look & Links & { look_hidden: boolean }, t = team.data as Team | null, look = t ? { ...t, flag: 0 } : own
  const urls = await signPhotos(db, [look.avatar, look.cover].filter(p => p !== null), me.id)
  return (
    <main>
      <Top title="프로필 꾸미기" back={ours ? '/feed' : '/settings'} />
      {on && <nav className="tabs" aria-label="프로필"><Link href="/profile" replace aria-current={ours ? 'page' : undefined}>우리 프로필</Link><Link href="/profile?me=1" replace aria-current={ours ? undefined : 'page'}>내 프로필</Link></nav>}
      {own.look_hidden && <p className="note">신고가 들어와 프로필을 다른 회원에게 보이지 않게 가렸어요. 운영팀이 확인하고 있어요.</p>}
      <LookForm key={ours ? 'us' : 'me'} me={me} look={look} urls={urls} locks={((perks.data as Grade | null)?.perks ?? []).filter(p => !p.ok)} team={t ? { name: t.name || `${me.nickname} ♥ ${partner!.nickname}`.slice(0, 20), shown: t.shown } : undefined} />
      {(ours || !on) && <AboutBox linked={on} />}
      {!ours && <MarkBox locked={((perks.data as Grade | null)?.perks ?? []).some(p => p.key === 'flag' && !p.ok)} />}
      {!ours && <Link className="btn" href={`/onboarding?next=${encodeURIComponent('/profile?me=1')}`}>이름, 생일, 캐릭터 바꾸기</Link>}
    </main>
  )
}
