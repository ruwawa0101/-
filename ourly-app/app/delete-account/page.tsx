import type { Metadata } from 'next'
import Link from 'next/link'
import { CONTACT } from '@/lib/legal'

export const metadata: Metadata = { title: '회원 탈퇴와 정보 삭제' }
/** 앱을 지웠거나 로그인하지 않아도 볼 수 있는 탈퇴 안내. 플레이스토어에 이 주소를 적는다. */
export default function DeleteAccount() {
  const mail = `mailto:${CONTACT}?subject=${encodeURIComponent('Ourly 회원 탈퇴 요청')}&body=${encodeURIComponent('가입한 이메일(카카오로 가입했다면 카카오 계정 이메일):\n앱에서 쓰던 이름:\n\n계정과 모든 정보를 지워주세요.')}`
  return <main className="legal"><h1>Ourly 회원 탈퇴</h1>
    <section className="card"><h2>바로 탈퇴하기</h2><p>앱이 없어도 여기에서 로그인해 바로 탈퇴할 수 있어요.</p><ol><li>아래 버튼을 눌러 로그인해요.</li><li>&lsquo;약관과 계정&rsquo;을 열어 &lsquo;회원 탈퇴&rsquo;를 눌러요.</li></ol><Link className="btn go" href="/settings#export">로그인하고 탈퇴하기</Link></section>
    <section className="card"><h2>이메일로 요청하기</h2><p>로그인할 수 없으면 가입한 이메일로 아래 주소에 보내주세요. 본인인지 확인하고 10일 안에 지운 뒤 답장해요.</p><a className="btn" href={mail}>{CONTACT}로 요청하기</a></section>
    <section><h2>지워지는 정보</h2><ul><li>계정, 이메일, 이름, 생일, 프로필과 표지 사진</li><li>올린 글, 사진, 후기, 댓글, 저장한 장소, 방문 기록, 점수</li><li>연결한 상대방과 함께 쓴 메모, 일정, 기념일, 버킷리스트는 연결이 끊긴 뒤 30일 안에 지워져요.</li></ul></section>
    <section><h2>남을 수 있는 정보</h2><ul><li>다른 회원이 저장한 공개 장소의 이름과 위치. 누가 등록했는지는 지워져요.</li><li>2026년 12월 30일 이전에 방문 인증을 쓴 시각은 6개월 뒤 지워요. 위치 좌표는 저장하지 않아요.</li><li>백업에 남은 자료는 백업 보관 기간이 지나면 사라져요.</li></ul></section>
    <section><h2>계정은 두고 일부만 지우고 싶다면</h2><p>글, 사진, 메모, 일정은 앱에서 하나씩 지울 수 있어요. 한꺼번에 지우고 싶으면 이메일로 알려주세요.</p></section>
  </main>
}
