import type { ReactNode } from 'react'

export type Phone = 'ios' | 'android' | 'kakao' | 'pc'
export const phoneOf = (): Phone => { const u = navigator.userAgent; return /KAKAOTALK/i.test(u) ? 'kakao' : /iPhone|iPad|iPod/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(u) ? 'android' : 'pc' }
export const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
export const SHARE = 'M12 15V3M8 6.500 12 2.500l4 4M8 10H5v11h14V10h-3', PLUS = 'M4 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3ZM12 8.500v7M8.500 12h7', BELL = 'M6 17V11a6 6 0 0 1 12 0v6l1.500 1.500h-15ZM10 21h4', MAN = 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20.500c.6-4 3.500-6 7.500-6s6.900 2 7.500 6'
/** 누를 것을 단추 모양으로 보여준다 */
export const Key = ({ d, children }: { d?: string; children: ReactNode }) => <span className="key">{d && <Ico d={d} />}{children}</span>

/** 바탕화면에 저장하는 법 */
export function HomeHelp({ phone }: { phone: Phone }) {
  if (phone === 'kakao') return <ol><li>카카오톡 안에서는 저장할 수 없어요. 먼저 밖에서 열어야 해요.</li><li>화면 구석의 <Key>⋯</Key> 또는 <Key>⋮</Key>를 눌러요.</li><li><Key>다른 브라우저로 열기</Key>를 눌러요.</li><li>열린 화면에서 이 안내를 다시 따라 해요.</li></ol>
  if (phone === 'ios') return <><ol><li><b>사파리</b>로 Ourly를 열어요. 크롬이나 카카오톡에서 열었으면 주소를 복사해 사파리에 붙여넣어요.</li><li>화면 아래(또는 위)의 <Key d={SHARE}>공유</Key> 버튼을 눌러요. 안 보이면 <Key>⋯</Key>를 먼저 눌러요.</li><li>목록을 위로 밀어 올려 <Key d={PLUS}>홈 화면에 추가</Key>를 눌러요.</li><li>&lsquo;웹 앱으로 열기&rsquo;가 보이면 켜두고, 오른쪽 위 <Key>추가</Key>를 눌러요.</li><li>바탕화면에 생긴 <b>Ourly 아이콘</b>으로 열어요. 처음에는 <b>한 번 더 로그인</b>해야 해요.</li></ol><p className="s">로그인을 다시 하는 건 정상이에요. 기록은 그대로 있어요.</p></>
  if (phone === 'android') return <ol><li><b>크롬</b>: 오른쪽 위 <Key>⋮</Key> → <Key d={PLUS}>홈 화면에 추가</Key> → <Key>설치</Key></li><li><b>삼성 인터넷</b>: 아래쪽 <Key>☰</Key> → <Key>현재 페이지 추가</Key> → <Key>홈 화면</Key></li><li>바탕화면이나 앱 목록에 생긴 <b>Ourly 아이콘</b>으로 열어요.</li></ol>
  return <ol><li>아이폰: 사파리에서 열고 <Key d={SHARE}>공유</Key> → <Key d={PLUS}>홈 화면에 추가</Key></li><li>안드로이드: 크롬에서 열고 <Key>⋮</Key> → <Key d={PLUS}>홈 화면에 추가</Key></li></ol>
}
/** 알림 켜는 법 */
export function PushSteps({ phone, inApp }: { phone: Phone; inApp: boolean }) {
  return <ol>{phone === 'ios' && !inApp && <><li><b>먼저 바탕화면에 저장</b>해야 해요. 아이폰은 저장한 앱에서만 알림이 와요.</li><li>사파리를 닫고, 바탕화면의 <b>Ourly 아이콘</b>으로 다시 열어요.</li></>}
    <li>오른쪽 위 <Key d={MAN}>내 캐릭터</Key>를 눌러 <b>마이</b>로 가요.</li><li><Key d={BELL}>알림</Key>을 펼치고 <Key>알림 켜기</Key>를 눌러요.</li><li>&lsquo;Ourly에서 알림을 보내고자 합니다&rsquo;가 뜨면 꼭 <Key>허용</Key>을 눌러요.</li><li><Key>시험 알림 받기</Key>를 누르고 앱을 닫은 채 1분쯤 기다려요. 알림이 오면 끝이에요!</li></ol>
}
/** 알림이 안 올 때 */
export function PushFix({ phone }: { phone: Phone }) {
  return <ul className="fix">{phone !== 'android' && <><li><b>&lsquo;허용 안 함&rsquo;을 눌렀어요</b><span>아이폰 <b>설정 → 알림 → Ourly</b>에서 <b>알림 허용</b>을 켜요.</span></li><li><b>설정에 Ourly가 없어요</b><span>사파리에서 켜서 그래요. 바탕화면의 Ourly 아이콘으로 열어 다시 켜주세요.</span></li><li><b>켰는데 조용해요</b><span>무음이나 방해금지(집중 모드)인지 보고, 설정 → 알림 → Ourly에서 잠금화면과 배너, 소리를 켜요.</span></li></>}
    {phone !== 'ios' && <><li><b>&lsquo;차단&rsquo;을 눌렀어요</b><span>안드로이드 <b>설정 → 애플리케이션 → Ourly</b>(없으면 크롬이나 삼성 인터넷) → <b>알림</b>을 켜요.</span></li><li><b>늦게 오거나 안 와요</b><span>같은 화면의 <b>배터리</b>를 <b>제한 없음</b>으로 바꿔요. 절전 모드에서는 늦을 수 있어요.</span></li></>}
    <li><b>상대방에게만 안 가요</b><span>휴대폰마다 따로 켜야 해요. 상대방 휴대폰에서도 같은 순서로 켜주세요.</span></li></ul>
}
