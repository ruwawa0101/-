import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return { id: '/', name: 'Ourly 아워리', short_name: 'Ourly', description: '우리 둘의 데이트 일정, 메모, 사진, 지도를 한곳에 모으는 앱', scope: '/', start_url: '/', categories: ['lifestyle', 'social'], dir: 'ltr', orientation: 'portrait', display: 'standalone', lang: 'ko', background_color: '#fff9f1', theme_color: '#ffe3e7',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }, { src: '/icon-mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    screenshots: ['우리 탭', '하루 일정', '우리 메모장'].map((label, i) => ({ src: `/shots/${i + 1}.png`, sizes: '1080x1920', type: 'image/png', form_factor: 'narrow' as const, label })),
    shortcuts: [['캘린더', '/calendar'], ['메모장', '/memo'], ['지도', '/map']].map(([name, url]) => ({ name, url, icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }] })) }
}
