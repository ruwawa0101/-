import type { Metadata } from 'next'
import Link from 'next/link'
import { acceptInvite } from '@/app/actions'
import { ActionForm } from '@/components/ActionForm'
import { CharacterImage } from '@/components/CharacterImage'
import { loadUs } from '@/lib/couple'

export const metadata: Metadata = { title: '우리 초대' }
export default async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const valid = /^[0-9a-f]{64}$/.test(token)
  const { db, couple } = await loadUs(valid ? `/invite/${token}` : '/')
  const { data } = valid ? await db.rpc('preview_invite', { token }) : { data: null }
  const from = (data as { nickname: string; character_key: string; is_mine: boolean }[] | null)?.[0]
  const stop = !from ? ['초대를 찾을 수 없어요', '링크가 만료됐거나 이미 사용됐어요. 상대방에게 새 링크를 부탁해주세요.']
    : from.is_mine ? ['내가 만든 초대예요', '이 링크를 상대방에게 보내주세요.']
    : couple?.status === 'active' ? ['이미 연결되어 있어요', '새로 연결하려면 설정에서 지금 연결을 먼저 끊어야 해요.'] : null
  if (stop) return <main><h1>{stop[0]}</h1><p>{stop[1]}</p><Link className="btn go" href="/">홈으로</Link></main>
  return (
    <main style={{ textAlign: 'center' }}>
      <CharacterImage value={from!.character_key} joy />
      <h1>{from!.nickname}님의 초대</h1>
      <p>연결하면 디데이, 기념일, 데이트 지도를 함께 보고 고칠 수 있어요. 혼자 담아둔 기록도 함께 옮겨져 상대방에게 보여요.</p>
      <p className="s">언제든 설정에서 혼자 연결을 끊을 수 있어요.</p>
      <ActionForm action={acceptInvite} label="연결하기"><input type="hidden" name="token" value={token} /></ActionForm>
    </main>
  )
}
