import type { Metadata } from 'next'
import Link from 'next/link'
import { answerRepChange, deleteAccount, disconnect, requestRepChange, signOut } from '../actions'
import { ActionForm } from '@/components/ActionForm'
import { Blocks } from '@/components/Blocks'
import { Consent } from '@/components/Consent'
import { RankName } from '@/components/RankName'
import { characterName } from '@/lib/characters'
import { loadUs } from '@/lib/couple'

export const metadata: Metadata = { title: '마이' }
export default async function Settings() {
  const { db, me, partner, couple, located, news } = await loadUs('/settings')
  const on = couple?.status === 'active' && partner
  const [{ data: rep }, { data: blocks }, { data: rank }, { data: admin }] = await Promise.all([on ? db.from('rep_requests').select('requested_by').eq('couple_id', couple.id).maybeSingle() : { data: null }, db.rpc('my_blocks'), db.from('profiles').select('rank_show').eq('id', me.id).maybeSingle(), db.rpc('am_admin')])
  return (
    <main>
      <div className="row sp"><h1>마이</h1></div>
      {admin === true && <Link className="btn go" href="/admin">운영자 화면</Link>}
      <section className="card"><h2>{on ? '우리 기록' : '내 기록'}</h2><ul className="menu">{[['/bucket', '버킷리스트'], ['/feed', '피드'], ['/calendar', '캘린더'], ['/stamps', '방문 스탬프'], ['/stats', '데이트 통계'], ['/courses', '데이트 코스'], ['/territory', '지역 점령'], ['/feed?tab=follow', '팔로우한 회원의 글'], ['/alerts', '알림']].map(([h, n]) => <li key={h}><Link href={h}><span>{n}</span></Link></li>)}</ul></section>
      <section className="card"><h2>내 정보</h2><div className="row sp"><p>{me.nickname}<br /><span className="s">{characterName(me.character_key)}</span></p><Link className="btn" href="/onboarding?next=/settings">바꾸기</Link></div><Link className="btn go" href="/profile?me=1">프로필 사진·소개·꾸미기</Link></section>
      {on && <section className="card"><h2>대표자</h2>
        <p>지금 대표자는 {couple.rep_id === me.id ? me.nickname : partner.nickname}님이에요.<br /><span className="s">대표자는 바로 공개할 수 있고, 다른 사람이 공개하려면 대표자가 승인해야 해요.</span></p>
        {!rep ? <ActionForm action={requestRepChange} label="바꾸자고 요청하기" primary={false} />
          : rep.requested_by === me.id ? <><p>상대방 동의를 기다리고 있어요.</p><ActionForm action={answerRepChange} label="요청 취소" primary={false}><input type="hidden" name="agree" value="no" /></ActionForm></>
          : <><p>{partner.nickname}님이 대표자를 바꾸자고 했어요.</p><div className="row"><ActionForm action={answerRepChange} label="동의하기"><input type="hidden" name="agree" value="yes" /></ActionForm><ActionForm action={answerRepChange} label="거절하기" primary={false}><input type="hidden" name="agree" value="no" /></ActionForm></div></>}
      </section>}
      {on && <section className="card"><h2>연결 끊기</h2><p className="s">상대방 동의 없이 끊을 수 있어요. 공개한 장소와 함께 있을 때 공개한 글, 후기는 바로 내려가고, 버킷리스트에 둘이 남긴 후기와 기념일은 30일 뒤에 지워져요. 내가 저장한 장소와 방문일, 내가 만든 코스는 내 계정에 남아요. 상대방이 만든 코스는 볼 수 없게 돼요.</p>
        <ActionForm action={disconnect} label="연결 끊기" confirm={`${partner.nickname}님과의 연결을 끊을까요? 다시 연결해도 예전 기록이 자동으로 합쳐지지는 않아요.`} /></section>}
      <section className="card"><h2>점령 순위</h2><RankName uid={me.id} first={rank?.rank_show === 'anon' ? 'anon' : 'name'} /></section>
      <section className="card"><h2>차단한 회원</h2><Blocks first={blocks ?? []} /></section>
      <section className="card"><h2>약관과 동의</h2><Consent first={{ location: located, marketing: news }} /><ul className="menu">{[['terms', '이용약관'], ['privacy', '개인정보 처리방침'], ['location', '위치정보 이용'], ['rules', '커뮤니티 규칙']].map(([k, n]) => <li key={k}><Link href={`/legal/${k}`}><span>{n}</span></Link></li>)}</ul></section>
      <section className="card"><h2>계정</h2><form action={signOut}><button>로그아웃</button></form>
        <ActionForm action={deleteAccount} label="회원 탈퇴" confirm="탈퇴하면 연결이 끊기고 내 계정과 올린 글, 사진, 후기가 바로 지워져요. 되돌릴 수 없어요." primary={false} /></section>
      <p className="s">가게 정보 출처: 소상공인시장진흥공단 상가(상권)정보 2026년 9월. 실제와 다르면 지도에서 '정보가 다른가요?'로 알려주세요.</p>
    </main>
  )
}
