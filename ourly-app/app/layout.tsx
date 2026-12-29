import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import { SITE_URL } from '@/lib/env'
import { DragScroll } from '@/components/DragScroll'
import { Kinds } from '@/components/Kinds'
import { loadKinds } from '@/lib/kinds-server'
import { TabBar } from '@/components/TabBar'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL), title: { default: 'Ourly', template: '%s · Ourly' }, description: '우리 둘의 기록을 쌓고 데이트 코스를 짜는 앱',
  robots: { index: false, follow: false },
}
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: [{ media: '(prefers-color-scheme: light)', color: '#ffe3e7' }, { media: '(prefers-color-scheme: dark)', color: '#4a323c' }] }

export default async function RootLayout({ children }: { children: ReactNode }) {
  const kinds = await loadKinds()
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jua&family=IBM+Plex+Sans+KR:wght@400;600&display=swap" />
      </head>
      <body><Kinds list={kinds}>{children}<TabBar /></Kinds><DragScroll /></body>
    </html>
  )
}
