/** 유튜브 주소에서 영상 ID를 꺼낸다. 다른 사이트나 잘못된 주소면 null. */
export function youtubeId(input: string): string | null {
  const v = input.trim()
  if (!v) return null
  try {
    const u = new URL(/^https?:\/\//i.test(v) ? v : 'https://' + v)
    const host = u.hostname.toLowerCase().replace(/^(www|m)\./, '')
    const id = host === 'youtu.be' ? u.pathname.split('/')[1]
      : host === 'youtube.com' ? u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1]
      : null
    return id && /^[\w-]{11}$/.test(id) ? id : null
  } catch { return null }
}
