import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ProfileForm } from '@/components/ProfileForm'
import type { Profile } from '@/lib/couple'
import { today } from '@/lib/dates'
import { safeNext } from '@/lib/safe-next'
import { requireUser } from '@/lib/supabase/server'

export const metadata: Metadata = { title: '내 정보' }
export default async function Onboarding({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const q = await searchParams, next = safeNext(typeof q.next === 'string' ? q.next : '/')
  const { db, uid } = await requireUser(`/onboarding?next=${encodeURIComponent(next)}`)
  const { data: agreed } = await db.from('agreements').select('version').maybeSingle()
  if (!agreed) redirect(`/welcome?next=${encodeURIComponent(`/onboarding?next=${encodeURIComponent(next)}`)}`)
  const { data } = await db.from('profiles').select('id, nickname, birthday, character_key').eq('id', uid).maybeSingle()
  return (
    <main>
      <div><h1>{data ? '내 정보 바꾸기' : '반가워요!'}</h1><p className="s">생일은 연결된 상대방만 볼 수 있어요. 이름과 캐릭터는 공개로 쓴 글, 후기, 댓글과 점령 순위에도 보여요.</p></div>
      <ProfileForm me={(data as Profile | null) ?? undefined} next={next} maxDate={today()} suggested={next.startsWith('/invite/') ? 'butter' : 'peach'} />
    </main>
  )
}
