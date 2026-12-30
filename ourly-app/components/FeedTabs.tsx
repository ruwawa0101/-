import Link from 'next/link'

export const FeedTabs = ({ at }: { at: 'feed' | 'talk' }) => <nav className="tabs" aria-label="피드 메뉴"><Link href="/feed" aria-current={at === 'feed' ? 'page' : undefined}>사진·영상</Link><Link href="/talk" aria-current={at === 'talk' ? 'page' : undefined}>커뮤니티</Link></nav>
