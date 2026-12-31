import { Top } from '@/components/Top'
import type { Metadata } from 'next'
import Link from 'next/link'
import { answerRepChange, deleteAccount, disconnect, requestRepChange } from '../actions'
import { ActionForm } from '@/components/ActionForm'
import { Blocks } from '@/components/Blocks'
import { Consent } from '@/components/Consent'
import { HomeGuard } from '@/components/HomeGuard'
import { MyCodes } from '@/components/MyCodes'
import { PushBox } from '@/components/PushBox'
import { Rejoin, type Again } from '@/components/Rejoin'
import { SignOut } from '@/components/SignOut'
import { ExportBox } from '@/components/ExportBox'
import { MyRequests, type Asked } from '@/components/MyRequests'
import { OpenBox } from '@/components/OpenBox'
import { GuideButton } from '@/components/Guide'
import { StartBox } from '@/components/StartBox'
import { OrderBox } from '@/components/OrderBox'
import { TextBox } from '@/components/TextBox'
import { SkinBox } from '@/components/SkinBox'
import { ToneBox } from '@/components/ToneBox'
import { SettingGroups } from '@/components/SettingGroups'
import { RankName } from '@/components/RankName'
import { characterName } from '@/lib/characters'
import { loadUs } from '@/lib/couple'

export const metadata: Metadata = { title: '마이' }
export default async function Settings() {
  const { db, me, partner, couple, located, news } = await loadUs('/settings')
  const on = couple?.status === 'active' && partner
  const [{ data: rep }, { data: blocks }, { data: rank }, { data: admin }, { data: asked }, { data: again }, { data: push }, { data: mutes }] = await Promise.all([on ? db.from('rep_requests').select('requested_by').eq('couple_id', couple.id).maybeSingle() : { data: null }, db.rpc('my_blocks'), db.from('profiles').select('rank_show').eq('id', me.id).maybeSingle(), db.rpc('am_admin'), db.rpc('my_place_requests'), db.rpc('my_rejoin'), db.rpc('my_push'), db.rpc('my_mutes')])
  return (
    <main>
      <Top title="마이" />
      {admin === true && <Link className="btn go" href="/admin">운영자 화면</Link>}
      <SettingGroups groups={[
        { id: 'me', title: '내 정보', note: '이름, 캐릭터, 프로필, 등급, 코드', node: <><section className="card"><div className="row sp"><p>{me.nickname}<br /><span className="s">{characterName(me.character_key)}</span></p><Link className="btn" href="/onboarding?next=/settings">바꾸기</Link></div><Link className="btn go" href="/profile?me=1">프로필 사진·소개·꾸미기</Link><ul className="menu"><li><Link href="/grade"><span>등급과 체험권</span></Link></li></ul></section><MyCodes linked={!!on} /></> },
        { id: 'log', title: on ? '우리 기록' : '내 기록', note: '버킷리스트, 캘린더, 스탬프, 통계, 코스, 점령', node: <><section className="card"><ul className="menu">{[['/bucket', '버킷리스트'], ['/calendar', '캘린더'], ['/stamps', '방문 스탬프'], ['/stats', '데이트 통계'], ['/recap', '이달의 우리 카드'], ['/courses', '데이트 코스'], ['/territory', '지역 점령']].map(([h, n]) => <li key={h}><Link href={h}><span>{n}</span></Link></li>)}</ul></section></> },
        { id: 'feed', title: '피드', note: '우리 글, 팔로우한 회원, 저장한 글', node: <><section className="card"><ul className="menu">{[['/feed', '우리 피드'], ['/people', '회원 찾기'], ['/feed?tab=follow', '팔로우한 회원의 글'], ['/feed?tab=saved', '저장한 글']].map(([h, n]) => <li key={h}><Link href={h}><span>{n}</span></Link></li>)}</ul></section></> },
        { id: 'alarm', title: '알림', note: '휴대폰 알림 켜기, 받을 소식 고르기', ids: ['push'], node: <><section className="card"><ul className="menu"><li><Link href="/alerts"><span>새 소식 보기</span></Link></li></ul></section><PushBox first={push?.prefs} ready={push?.key ?? null} admin={admin === true} /></> },
        ...(on || again ? [{ id: 'link', title: '상대방과 연결', note: on ? '대표자 바꾸기, 연결 끊기' : '다시 연결하기', now: !!(on && rep && rep.requested_by !== me.id) || (again as Again | null)?.state === 'got', node: <>{again && <Rejoin r={again as Again} />}
      {on && <section className="card"><h2>대표자</h2>
        <p>지금 대표자는 {couple.rep_id === me.id ? me.nickname : partner.nickname}님이에요.<br /><span className="s">대표자는 바로 공개할 수 있고, 다른 사람이 공개하려면 대표자가 승인해야 해요.</span></p>
        {!rep ? <ActionForm action={requestRepChange} label="바꾸자고 요청하기" primary={false} />
          : rep.requested_by === me.id ? <><p>상대방 동의를 기다리고 있어요.</p><ActionForm action={answerRepChange} label="요청 취소" primary={false}><input type="hidden" name="agree" value="no" /></ActionForm></>
          : <><p>{partner.nickname}님이 대표자를 바꾸자고 했어요.</p><div className="row"><ActionForm action={answerRepChange} label="동의하기"><input type="hidden" name="agree" value="yes" /></ActionForm><ActionForm action={answerRepChange} label="거절하기" primary={false}><input type="hidden" name="agree" value="no" /></ActionForm></div></>}
      </section>}
      {on && <section className="card"><h2>연결 끊기</h2><p className="s">상대방 동의 없이 끊을 수 있어요. 공개한 장소와 함께 있을 때 공개한 글, 후기는 바로 내려가고, 버킷리스트에 둘이 남긴 후기와 기념일은 30일 뒤에 지워져요. 내가 저장한 장소와 방문일, 내가 만든 코스는 내 계정에 남아요. 상대방이 만든 코스는 볼 수 없게 돼요.</p>
        <ActionForm action={disconnect} label="연결 끊기" confirm={`${partner.nickname}님과의 연결을 끊을까요? 30일 안에 둘 다 동의하면 되돌릴 수 있어요.`} /></section>}</> }] : []),
        { id: 'safe', title: '공개와 안전', note: '프로필 공개 범위, 집 위치, 순위 이름, 차단', ids: ['rank', 'open', 'home'], node: <><OpenBox /><HomeGuard /><section className="card" id="rank"><h2>점령 순위</h2><RankName uid={me.id} first={rank?.rank_show === 'anon' ? 'anon' : 'name'} /></section><section className="card"><h2>차단한 회원</h2><Blocks first={blocks ?? []} mutes={mutes ?? 0} /></section></> },
        { id: 'view', title: '테마와 화면', note: '앱 테마, 글씨 크기, 밝기, 우리 탭 순서', ids: ['skin', 'text', 'tone', 'order', 'first'], node: <><SkinBox /><TextBox /><ToneBox /><OrderBox /><StartBox /></> },
        { id: 'help', title: '도움말과 요청', note: '사용 안내, 공지, 개발자에게 요청', node: <><section className="card"><GuideButton /><ul className="menu">{[['/help', '공지'], ['/help?tab=faq', '자주 묻는 질문'], ['/help?tab=ask', '개발자에게 요청']].map(([h, n]) => <li key={h}><Link href={h}><span>{n}</span></Link></li>)}</ul></section><MyRequests first={(asked ?? []) as Asked[]} /></> },
        { id: 'account', title: '약관과 계정', note: '약관, 기록 내려받기, 로그아웃, 탈퇴', ids: ['export'], node: <><ExportBox /><section className="card"><h2>약관과 동의</h2><Consent first={{ location: located, marketing: news }} /><ul className="menu">{[['terms', '이용약관'], ['privacy', '개인정보 처리방침'], ['location', '위치정보 이용'], ['rules', '커뮤니티 규칙']].map(([k, n]) => <li key={k}><Link href={`/legal/${k}`}><span>{n}</span></Link></li>)}</ul></section><section className="card"><h2>계정</h2><SignOut />
        <ActionForm action={deleteAccount} label="회원 탈퇴" confirm="탈퇴하면 연결이 끊기고 내 계정과 올린 글, 사진, 후기가 바로 지워져요. 되돌릴 수 없어요." primary={false} /></section></> },
      ]} />
      <p className="s">가게 정보 출처: 소상공인시장진흥공단 상가(상권)정보 2026년 9월. 실제와 다르면 지도에서 '정보가 다른가요?'로 알려주세요.</p>
    </main>
  )
}
