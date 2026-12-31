'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { current } from '@/lib/push'
import { HomeHelp, installed, phoneOf, PushFix, PushSteps, type Phone } from './PushHelp'

const KEY = 'ourly-guide'
type Step = 'app' | 'first' | 'home' | 'push'
type Ask = Event & { prompt: () => Promise<void> }
const APP = [['🏠', '우리', '디데이와 오늘 일정, 버킷리스트, 메모장이 모여 있어요. 순서도 바꿀 수 있어요.'], ['📅', '캘린더', '데이트와 여행을 잡고, 영화표나 기차표 사진도 붙여요. 상대방에게 알림이 가요.'], ['➕', '작성', '사진 올리기, 장소 추가, 코스 짜기를 어디서든 바로 해요.'], ['📍', '지도', '가고 싶은 곳을 저장하고, 다녀온 동네를 색으로 채워요. 점령도 여기에 있어요.'], ['📷', '피드', '데이트 사진을 모아요. 처음에는 우리만 보이고, 고른 글만 공개해요.'], ['🙂', '마이', '오른쪽 위 내 캐릭터예요. 프로필, 알림, 테마, 공개 범위를 바꿔요.']]
const FIRST = [['상대방과 연결하기', '우리 탭에서 초대 링크를 보내요. 상대방이 가입하고 링크를 누르면 연결돼요. 혼자 먼저 써도 괜찮아요.'], ['처음 만난 날 적기', '우리 탭 맨 위를 누르고 ‘처음 만난 날’을 적어요. 디데이와 기념일이 저절로 채워져요.'], ['첫 데이트 일정 잡기', '캘린더에서 날짜를 누르고 할 일과 시간을 적어요. 둘 다 알림을 받아요.']]
/** 앱에 들어올 때 뜨는 사용 안내. '다시 안 보기'를 누르기 전까지 앱을 새로 열 때마다 한 번 나온다. */
export function Guide() {
  const path = usePathname(), router = useRouter(), box = useRef<HTMLDialogElement>(null), ask = useRef<Ask | null>(null)
  const [steps, setSteps] = useState<Step[]>([]), [at, setAt] = useState(0), [phone, setPhone] = useState<Phone>('pc'), [can, setCan] = useState(false), step = steps[at]
  const show = useCallback(async (all: boolean) => {
    let on = false
    try { on = !!await current() && Notification.permission === 'granted' } catch { /* 알 수 없으면 켜는 법을 보여준다 */ }
    setPhone(phoneOf()); setAt(0); setSteps(['app', 'first', ...(all || !installed() ? ['home' as const] : []), ...(all || !on ? ['push' as const] : [])])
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
        {step === 'app' && <><h2>Ourly는 우리 둘의 데이트 앱이에요</h2><p className="s">아래 메뉴마다 이런 걸 해요.</p><ul>{APP.map(([i, n, t]) => <li key={n}><span aria-hidden="true">{i}</span><p><b>{n}</b><br /><span className="s">{t}</span></p></li>)}</ul></>}
        {step === 'first' && <><h2>처음에 이 세 가지만 해보세요</h2><ol>{FIRST.map(([n, d]) => <li key={n}><b>{n}</b><br /><span className="s">{d}</span></li>)}</ol></>}
        {step === 'home' && <><h2>휴대폰 바탕화면에 저장하기</h2><p className="s">저장하면 앱처럼 아이콘을 눌러 바로 열 수 있어요.{phone === 'ios' && ' 아이폰은 저장해야 알림도 받을 수 있어요.'}</p>{phone === 'android' && can && <button type="button" className="go" onClick={install}>바탕화면에 바로 저장하기</button>}<HomeHelp phone={phone} /></>}
        {step === 'push' && <><h2>알림 켜기</h2><p className="s">데이트 전에, 상대방이 일정이나 사진을 올렸을 때, 기념일에 알려드려요. 앱을 꺼도 와요.</p>
          <PushSteps phone={phone} inApp={installed()} />{(phone !== 'ios' || installed()) && phone !== 'kakao' && <button type="button" className="go" onClick={() => { close(); router.push('/settings#push') }}>알림 켜러 가기</button>}
          <details><summary>알림이 안 와요</summary><PushFix phone={phone} /></details></>}
      </div>
      <div className="two">{at > 0 ? <button type="button" onClick={() => setAt(at - 1)}>이전</button> : <button type="button" onClick={never}>다시 안 보기</button>}{at < steps.length - 1 ? <button type="button" className="go" onClick={() => setAt(at + 1)}>다음</button> : <button type="button" className="go" onClick={close}>시작하기</button>}</div>
      {at > 0 && <button type="button" className="link" onClick={never}>다시 안 보기</button>}
    </div></dialog>
  )
}
/** 닫은 안내를 다시 여는 버튼 */
export const GuideButton = () => <button type="button" onClick={() => dispatchEvent(new Event(KEY))}>사용 안내 다시 보기</button>
