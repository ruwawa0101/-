'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

const TABS = [
  { href: '/', name: '우리', also: [], icon: 'M4 11l8-7 8 7v8a1.500 1.500 0 0 1-1.500 1.500h-13A1.500 1.500 0 0 1 4 19ZM9.500 20.500v-6h5v6' },
  { href: '/map', name: '지도', also: ['/courses'], icon: 'M12 21c-5-6-7-8.500-7-12a7 7 0 0 1 14 0c0 3.500-2 6-7 12ZM12 11.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z' },
  { href: '/bucket', name: '버킷', also: [], icon: 'M12 20.500C5.500 15.500 3 12.300 3 8.700 3 6 5 4 7.500 4 9.400 4 11 5 12 6.800 13 5 14.600 4 16.500 4 19 4 21 6 21 8.700c0 3.600-2.500 6.800-9 11.800Z' },
  { href: '/settings', name: '마이', also: [], icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.500 20.500c.6-4 3.500-6 7.500-6s6.900 2 7.500 6' },
]
/** 화면 아래 메뉴. 로그인, 첫 등록, 초대 화면에서는 보이지 않는다. */
export function TabBar() {
  const path = usePathname(), at = TABS.find(t => [t.href, ...t.also].includes(path))
  if (!at) return null
  return (
    <nav className="tabbar" aria-label="메뉴"><div>{TABS.map(t => (
      <Link key={t.href} href={t.href} aria-current={t === at ? 'page' : undefined}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={t.icon} /></svg>{t.name}</Link>))}</div></nav>
  )
}
