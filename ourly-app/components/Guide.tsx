'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { current } from '@/lib/push'

const KEY = 'ourly-guide'
type Step = 'app' | 'home' | 'push'
type Phone = 'ios' | 'android' | 'kakao' | 'pc'
type Ask = Event & { prompt: () => Promise<void> }
const APP = [['📍', '지도', '가고 싶은 곳을 저장하고, 다녀오면 우리 지도가 채워져요.'], ['📅', '일정', '데이트 날짜를 잡으면 가기 전에 알려드려요.'], ['💗', '버킷리스트', '둘 다 후기를 남기면 하트가 채워져요.'], ['📷', '피드', '처음에는 우리만 봐요. 원할 때만 공개해요.'], ['👑', '점령', '많이 다닌 동네의 주인이 돼요.']]
const phoneOf = (): Phone => { const u = navigator.userAgent; return /KAKAOTALK/i.test(u) ? 'kakao' : /iPhone|iPad|iPod/.test(u) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'ios' : /Android/.test(u) ? 'android' : 'pc' }
const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
/** 앱에 들어올 때 뜨는 사용 안내. '다시 안 보기'를 누르기 전까지 앱을 새로 열 때마다 한 번 나온다. */
export function Guide() {
  const path = usePathname(), router = useRouter(), box = useRef<HTMLDialogElement>(null), ask = useRef<Ask | null>(null)
  const [steps, setSteps] = useState<Step[]>([]), [at, setAt] = useState(0), [phone, setPhone] = useState<Phone>('pc'), [can, setCan] = useState(false), step = steps[at]
  const show = useCallback(async (all: boolean) => {
    let on = false
    try { on = !!await current() && Notification.permission === 'granted' } catch { /* 알 수 없으면 켜는 법을 보여준다 */ }
    setPhone(phoneOf()); setAt(0); setSteps(['app', ...(all || !installed() ? ['home' as const] : []), ...(all || !on ? ['push' as const] : [])])
    if (!box.current?.open) box.current?.showModal()
  }, [])
  useEffect(() => {
    const keep = (e: Event) => { e.preventDefault(); ask.current = e as Ask; setCan(true) }, again = () => show(true)
    addEventListener('beforeinstallprompt', keep); addEventListener(KEY, again)
    return () => { removeEventListener('beforeinstallprompt', keep); removeEventListener(KEY, again) }
  }, [show])
  useEffect(() => {
    if (!['/', '/map', '/feed'].includes(path) || /[?&](new|add|id|find)=/.test(location.search)) return
    try { if (localStorage.getItem(KEY) || sessionStorage.getItem(KEY)) return; sessionStorage.setItem(KEY, '1') } catch { return }
    show(false)
  }, [path, show])
  const close = () => box.current?.close(), never = () => { try { localStorage.setItem(KEY, '1') } catch { /* 기억하지 못하면 다음에 또 나온다 */ } close() }
  const install = async () => { await ask.current?.prompt(); ask.current = null; setCan(false) }
  return (
    <dialog className="sheet guide" ref={box} aria-label="사용 안내" onClick={e => { if (e.target === box.current) close() }}><div>
      <div className="row sp"><span className="s">사용 안내 {at + 1}/{steps.length}</span><button type="button" className="link" onClick={close}>닫기</button></div>
      <div className="stack" aria-live="polite">
        {step === 'app' && <><h2>Ourly는 우리 둘의 데이트 앱이에요</h2><ul>{APP.map(([i, n, t]) => <li key={n}><span aria-hidden="true">{i}</span><p><b>{n}</b><br /><span className="s">{t}</span></p></li>)}</ul></>}
        {step === 'home' && <><h2>휴대폰 바탕화면에 저장하기</h2><p className="s">저장하면 앱처럼 아이콘을 눌러 바로 열 수 있어요.</p>
          {phone === 'kakao' ? <ol><li>카카오톡 안에서는 저장할 수 없어요.</li><li>화면 구석의 <b>메뉴(⋯ 또는 ⋮)</b>를 눌러요.</li><li><b>다른 브라우저로 열기</b>를 눌러요. 열린 화면에서 이 안내를 다시 볼 수 있어요.</li></ol>
          : phone === 'ios' ? <ol><li><b>사파리</b>에서 Ourly를 열어요.</li><li><b>공유 버튼</b>(네모에서 위로 나가는 화살표)을 눌러요. 안 보이면 <b>⋯</b> 안에 있어요.</li><li>목록을 내려 <b>홈 화면에 추가</b>를 누르고 <b>추가</b>를 눌러요.</li></ol>
          : phone === 'android' ? <>{can && <button type="button" className="go" onClick={install}>바탕화면에 바로 저장하기</button>}<ol><li><b>크롬</b>: 오른쪽 위 <b>⋮</b> → <b>홈 화면에 추가</b> → <b>설치</b> 또는 <b>추가</b></li><li><b>삼성 인터넷</b>: 아래쪽 <b>☰</b> → <b>현재 페이지 추가</b> → <b>홈 화면</b></li></ol></>
          : <ol><li>아이폰: 사파리에서 열고 <b>공유 버튼 → 홈 화면에 추가</b></li><li>안드로이드: 크롬에서 열고 <b>⋮ → 홈 화면에 추가</b></li></ol>}</>}
        {step === 'push' && <><h2>알림 켜기</h2><p className="s">앱을 꺼도 데이트 일정, 상대방 소식, 기념일을 알려드려요.</p>
          {phone === 'ios' && !installed() ? <ol><li>먼저 앞에서 본 대로 <b>홈 화면에 추가</b>해요. 아이폰은 그 앱에서만 알림이 와요.</li><li>바탕화면의 <b>Ourly 아이콘</b>으로 열어요.</li><li>오른쪽 위 내 캐릭터(<b>마이</b>) → <b>알림 → 알림 켜기</b>를 누르고 <b>허용</b>을 눌러요.</li></ol>
          : <><ol><li>아래 <b>알림 켜러 가기</b>를 눌러요. (마이 → 알림에도 있어요)</li><li><b>알림 켜기</b>를 누르고 <b>허용</b>을 눌러요.</li><li><b>시험 알림 받기</b>로 잘 오는지 확인해요.</li></ol><button type="button" onClick={() => { close(); router.push('/settings#push') }}>알림 켜러 가기</button></>}
          <p className="s">휴대폰마다 한 번씩 켜야 해요. 상대방 휴대폰에서도 켜주세요.</p></>}
      </div>
      <div className="two">{at > 0 ? <button type="button" onClick={() => setAt(at - 1)}>이전</button> : <button type="button" onClick={never}>다시 안 보기</button>}{at < steps.length - 1 ? <button type="button" className="go" onClick={() => setAt(at + 1)}>다음</button> : <button type="button" className="go" onClick={close}>시작하기</button>}</div>
      {at > 0 && <button type="button" className="link" onClick={never}>다시 안 보기</button>}
    </div></dialog>
  )
}
/** 닫은 안내를 다시 여는 버튼 */
export const GuideButton = () => <button type="button" onClick={() => dispatchEvent(new Event(KEY))}>사용 안내 다시 보기</button>
