import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { SITE_URL } from '@/lib/env'
import { DragScroll } from '@/components/DragScroll'
import { ErrorLog } from '@/components/ErrorLog'
import { Guide } from '@/components/Guide'
import { Kinds } from '@/components/Kinds'
import { loadKinds } from '@/lib/kinds-server'
import { TabBar } from '@/components/TabBar'
import { FONTS } from '@/lib/skin'
import { Tone } from '@/components/ToneBox'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL), title: { default: 'Ourly', template: '%s · Ourly' }, description: '우리 둘의 기록을 쌓고 데이트 코스를 짜는 앱',
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffe3e7' }, { media: '(prefers-color-scheme: dark)', color: '#4a323c' }] }

export default async function RootLayout({ children }: { children: ReactNode }) {
  const kinds = await loadKinds()
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        {/* 화면이 그려지기 전에 고른 밝기를 칠해 번쩍이지 않게 한다. */}
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('ourly-tone');if(t==='light'||t==='dark')document.documentElement.dataset.tone=t;var z=localStorage.getItem('ourly-text');if(z==='big'||z==='huge')document.documentElement.dataset.text=z;var k=localStorage.getItem('ourly-skin');if(k){document.documentElement.dataset.skin=k;var u=" + JSON.stringify(FONTS) + "[k];if(u){var l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family='+u+'&display=swap';document.head.append(l)}}}catch(e){}try{if(!sessionStorage.getItem('ourly-on')){sessionStorage.setItem('ourly-on','1');var f=localStorage.getItem('ourly-first');if(location.pathname==='/'&&!location.search&&(f==='/map'||f==='/feed'))location.replace(f)}}catch(e){}" }} />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jua&family=IBM+Plex+Sans+KR:wght@400;600&display=swap" />
      </head>
      <body><Kinds list={kinds}>{children}<TabBar /></Kinds><Guide /><DragScroll /><Tone /><ErrorLog /></body>
    </html>
  )
}
