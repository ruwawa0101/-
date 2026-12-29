'use client'
import { useEffect } from 'react'
import { report } from '@/lib/error-log'

export default function ErrorPage({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => { report(error) }, [error])
  return <main><h1>잠시 문제가 생겼어요</h1><p>인터넷 연결을 확인하고 다시 해주세요. 입력한 기록은 지워지지 않았어요.</p><button className="go" onClick={reset}>다시 시도</button></main>
}
