import type { NextConfig } from 'next'

const config: NextConfig = {
  poweredByHeader: false,
  // 방금 본 화면으로 돌아가면 30초 동안은 다시 묻지 않고 바로 보여준다. 저장하거나 고치면 새로 불러온다.
  experimental: { staleTimes: { dynamic: 30 } },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        // 초대 링크의 토큰이 다른 사이트로 새지 않게 주소의 앞부분만 보낸다.
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
      ],
    }]
  },
}
export default config
