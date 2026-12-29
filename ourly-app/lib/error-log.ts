import { clean } from './clean'
import { createClient } from './supabase/client'

// 인터넷이 끊기거나 새 버전이 올라가는 동안 생기는 것은 고칠 오류가 아니다.
const SKIP = /ResizeObserver|^Script error|AbortError|aborted|Load failed|Failed to fetch|NetworkError|network connection|ChunkLoadError|Loading chunk|NEXT_REDIRECT|NEXT_NOT_FOUND/i
const sent = new Set<string>()
export function report(e: unknown) {
  try {
    const x = e as { message?: string; digest?: string; stack?: string; name?: string } | null, message = clean([x?.message || (typeof e === 'string' ? e : ''), x?.digest && `(${x.digest})`].filter(Boolean).join(' '))
    if (!message || SKIP.test(message) || SKIP.test(x?.name ?? '') || sent.has(message) || sent.size > 9) return
    sent.add(message)
    const u = navigator.userAgent, device = `${/iPhone|iPad/.test(u) ? '아이폰' : /Android/.test(u) ? '안드로이드' : '컴퓨터'} ${/CriOS|Chrome/.test(u) ? '크롬' : /SamsungBrowser/.test(u) ? '삼성 인터넷' : /Safari/.test(u) ? '사파리' : ''}`.trim()
    createClient().rpc('log_error', { message, path: clean(location.pathname), stack: clean(x?.stack ?? '').slice(0, 1000), device }).then(() => {}, () => {})
  } catch { /* 오류를 적다가 또 오류를 내지 않는다 */ }
}
