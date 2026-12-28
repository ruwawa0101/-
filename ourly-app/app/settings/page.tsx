import type { Metadata } from 'next'
import Link from 'next/link'
import { answerRepChange, deleteAccount, disconnect, requestRepChange, signOut } from '../actions'
import { ActionForm } from '@/components/ActionForm'
import { characterName } from '@/lib/characters'
import { loadUs } from '@/lib/couple'

export const metadata: Metadata = { title: '설정' }
export default async function Settings() {
  const { db, me, partner, couple } = await loadUs('/settings')
  const on = couple?.status === 'active' && partner
  const { data: rep } = on ? await db.from('rep_requests').select('requested_by').eq('couple_id', couple.id).maybeSingle() : { data: null }
  return (
    <main>
      <div className="row sp"><h1>설정</h1><Link className="btn" href="/">홈으로</Link></div>
      <section className="card"><h2>내 정보</h2><div className="row sp"><p>{me.nickname}<br /><span className="s">{characterName(me.character_key)}</span></p><Link className="btn" href="/onboarding?next=/settings">바꾸기</Link></div></section>
      {on && <section className="card"><h2>대표자</h2>
        <p>지금 대표자는 {couple.rep_id === me.id ? me.nickname : partner.nickname}님이에요.<br /><span className="s">대표자는 바로 공개할 수 있고, 다른 사람이 공개하려면 대표자가 승인해야 해요.</span></p>
        {!rep ? <ActionForm action={requestRepChange} label="바꾸자고 요청하기" primary={false} />
          : rep.requested_by === me.id ? <><p>상대방 동의를 기다리고 있어요.</p><ActionForm action={answerRepChange} label="요청 취소" primary={false}><input type="hidden" name="agree" value="no" /></ActionForm></>
          : <><p>{partner.nickname}님이 대표자를 바꾸자고 했어요.</p><div className="row"><ActionForm action={answerRepChange} label="동의하기"><input type="hidden" name="agree" value="yes" /></ActionForm><ActionForm action={answerRepChange} label="거절하기" primary={false}><input type="hidden" name="agree" value="no" /></ActionForm></div></>}
      </section>}
      {on && <section className="card"><h2>연결 끊기</h2><p className="s">상대방 동의 없이 끊을 수 있어요. 공개한 장소는 바로 내려가고, 버킷리스트에 둘이 남긴 후기와 기념일은 30일 뒤에 지워져요. 내가 저장한 장소와 방문일, 내가 만든 코스는 내 계정에 남아요. 상대방이 만든 코스는 볼 수 없게 돼요.</p>
        <ActionForm action={disconnect} label="연결 끊기" confirm={`${partner.nickname}님과의 연결을 끊을까요? 다시 연결해도 예전 기록이 자동으로 합쳐지지는 않아요.`} /></section>}
      <section className="card"><h2>계정</h2><form action={signOut}><button>로그아웃</button></form>
        <ActionForm action={deleteAccount} label="회원 탈퇴" confirm="탈퇴하면 연결이 끊기고 내 계정은 바로 지워져요. 되돌릴 수 없어요." primary={false} /></section>
    </main>
  )
}
