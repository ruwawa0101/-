/** 인스타그램, 유튜브 채널 주소나 아이디를 저장할 모양으로 바꾼다. 비우면 '', 알아볼 수 없으면 null. */
export function instagram(v: string): string | null {
  v = v.trim()
  if (!v) return ''
  const m = v.match(/^(?:https?:\/\/)?(?:www\.|m\.)?instagram\.com\/([^/?#]+)/i)
  v = (m ? m[1] : v).replace(/^@/, '')
  return /^[A-Za-z0-9._]{1,30}$/.test(v) && !/^(p|reel|reels|stories|explore)$/i.test(v) ? v : null
}
export function channel(v: string): string | null {
  v = v.trim()
  if (!v) return ''
  try { v = decodeURIComponent(v) } catch { /* 그대로 쓴다 */ }
  const m = v.match(/^(?:https?:\/\/)?(?:www\.|m\.)?youtube\.com\/(?:channel\/(UC[\w-]{22})|(@[^/?#]+))/i)
  if (m) v = m[1] || m[2]
  if (/^UC[\w-]{22}$/.test(v)) return v
  v = '@' + v.replace(/^@/, '')
  return /^@[\p{L}\p{N}._·-]{3,30}$/u.test(v) ? v : null
}
export const igUrl = (ig: string) => `https://www.instagram.com/${encodeURIComponent(ig)}/`
export const ytUrl = (yt: string) => `https://www.youtube.com/${yt[0] === '@' ? '@' + encodeURIComponent(yt.slice(1)) : 'channel/' + encodeURIComponent(yt)}`
