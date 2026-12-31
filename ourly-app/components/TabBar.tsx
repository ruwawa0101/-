'use client'
import { useEffect, useRef } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
const PIN = 'M12 21c-5-6-7-8.500-7-12a7 7 0 0 1 14 0c0 3.500-2 6-7 12ZM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z', HEART = 'M12 20.500C5.500 15.500 3 12.300 3 8.700 3 6 5 4 7.500 4 9.400 4 11 5 12 6.800 13 5 14.600 4 16.500 4 19 4 21 6 21 8.700c0 3.600-2.500 6.800-9 11.800Z'
const PIC = 'M3.500 8A4.500 4.500 0 0 1 8 3.500h8A4.500 4.500 0 0 1 20.500 8v8a4.500 4.500 0 0 1-4.500 4.500H8A4.500 4.500 0 0 1 3.500 16ZM3.500 15l4.500-4 4 3.500 3-2.500 5.500 4.500M15.500 8.500h.1'
const TABS: { href: string; name: string; also: string[]; icon: string }[] = [
  { href: '/', name: '우리', also: ['/memo', '/pick', '/stamps', '/stats', '/bucket', '/alerts', '/recap'], icon: 'M4 11l8-7 8 7v8a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19ZM9.500 20.500v-6h5v6' },
  { href: '/calendar', name: '캘린더', also: [], icon: 'M4 8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3ZM4 10h16M8 3v4M16 3v4' },
  { href: '/map', name: '지도', also: ['/courses', '/territory', '/been'], icon: PIN },
  { href: '/feed', name: '피드', also: ['/member', '/people', '/ranks', '/videos', '/talk'], icon: PIC },
]
/** 오른쪽 위 내 사진으로 들어가는 화면. 메뉴는 보이지만 골라진 칸은 없다. */
const MY = ['/settings', '/profile', '/help', '/grade']
const WRITE = [
  ['/feed?new=1', '사진·영상 올리기', PIC],
  ['/talk?new=1', '커뮤니티에 묻기', 'M4 7.500A3.500 3.500 0 0 1 7.500 4h9A3.500 3.500 0 0 1 20 7.500v5a3.500 3.500 0 0 1-3.500 3.500H12l-4.500 4v-4A3.500 3.500 0 0 1 4 12.500ZM8.500 10h.1M12 10h.1M15.500 10h.1'],
  ['/map?add=1', '장소 추가', PIN], ['/courses?new=1', '코스 짜기', 'M6 20.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM18 8.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM8.500 18H15a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6'],
  ['/bucket', '버킷 후기', HEART], ['/pick', '랜덤 추천', 'M4 8.500A4.500 4.500 0 0 1 8.500 4h7A4.500 4.500 0 0 1 20 8.500v7a4.500 4.500 0 0 1-4.500 4.500h-7A4.500 4.500 0 0 1 4 15.500ZM8.500 8.500h.1M15.500 15.500h.1M12 12h.1M15.500 8.500h.1M8.500 15.500h.1'], ['/calendar?add=1', '일정·기념일', 'M4 8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3ZM4 10h16M8 3v4M16 3v4'],
] as const
/** 화면 아래 메뉴. 로그인, 첫 등록, 초대 화면에서는 보이지 않는다. */
export function TabBar() {
  const path = usePathname(), box = useRef<HTMLDialogElement>(null), at = TABS.find(t => [t.href, ...t.also].includes(path)), my = MY.includes(path)
  const router = useRouter()
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const saved = () => { clearTimeout(t); t = setTimeout(() => router.refresh(), 1000) }
    window.addEventListener('ourly-saved', saved)
    return () => { clearTimeout(t); window.removeEventListener('ourly-saved', saved) }
  }, [router])
  if (!at && !my) return null
  const tab = (t: typeof TABS[number]) => <Link key={t.href} href={t.href} prefetch aria-current={t === at ? 'page' : undefined}><Icon d={t.icon} />{t.name}</Link>
  return (
    <>
      <nav className="tabbar" aria-label="메뉴"><div>{TABS.slice(0, 2).map(tab)}<button type="button" onClick={() => box.current?.showModal()}><span aria-hidden="true"><Icon d="M12 5v14M5 12h14" /></span>작성</button>{TABS.slice(2).map(tab)}</div></nav>
      <dialog className="sheet" ref={box} aria-label="작성" onClick={e => { if (e.target === box.current) box.current.close() }}><div>
        <h2>무엇을 남길까요?</h2>
        <div className="tiles two">{WRITE.map(([href, name, icon]) => <Link key={href} href={href} onClick={() => box.current?.close()}><Icon d={icon} />{name}</Link>)}</div>
        <button type="button" onClick={() => box.current?.close()}>닫기</button></div></dialog>
    </>
  )
}
