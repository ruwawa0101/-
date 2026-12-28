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
export const MAX_VIDEOS = 3
/** 여러 칸에 적은 주소를 영상 ID로 바꾼다. 빈 칸과 겹치는 영상은 빼고, 잘못된 주소가 있으면 null. */
export function youtubeIds(list: string[]): string[] | null {
  const ids = list.filter(v => v.trim()).map(youtubeId)
  return ids.includes(null) ? null : [...new Set(ids as string[])].slice(0, MAX_VIDEOS)
}
