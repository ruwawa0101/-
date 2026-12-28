import Link from 'next/link'

const TABS = [['map', '/map', '장소'], ['courses', '/courses', '코스']] as const
export const MapTabs = ({ at }: { at: 'map' | 'courses' }) => (
  <nav className="tabs" aria-label="지도 메뉴">{TABS.map(([k, href, name]) => <Link key={k} href={href} aria-current={at === k ? 'page' : undefined}>{name}</Link>)}</nav>
)
