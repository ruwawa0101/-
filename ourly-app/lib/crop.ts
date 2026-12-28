/** 사진 맞추기. s는 틀을 꽉 채우는 크기를 1로 본 배율, x와 y는 틀 크기에 견준 사진 가운데의 위치(0이면 한가운데). */
export type View = { s: number; x: number; y: number }
export const FILL: View = { s: 1, x: 0, y: 0 }, MAX_ZOOM = 5
type Size = { width: number; height: number }
/** 사진 전체가 보이는 배율. 사진과 틀의 모양이 같으면 1. */
export const whole = (img: Size, w: number, h: number) => Math.min(w / img.width, h / img.height) / Math.max(w / img.width, h / img.height)
export const place = (img: Size, w: number, h: number, v: View) => { const k = Math.max(w / img.width, h / img.height) * v.s, iw = img.width * k, ih = img.height * k; return { iw, ih, left: w / 2 + v.x * w - iw / 2, top: h / 2 + v.y * h - ih / 2 } }
/** 사진이 틀보다 크면 빈 곳이 생기지 않게, 작으면 틀 밖으로 나가지 않게 한다. */
export function hold(img: Size, w: number, h: number, v: View): View {
  const s = Math.min(MAX_ZOOM, Math.max(whole(img, w, h), v.s)), { iw, ih } = place(img, w, h, { ...v, s }), a = Math.abs(iw - w) / 2 / w, b = Math.abs(ih - h) / 2 / h
  return { s, x: Math.min(a, Math.max(-a, v.x)) || 0, y: Math.min(b, Math.max(-b, v.y)) || 0 }
}
/** 화면과 저장이 똑같이 나오도록 한 함수로 그린다. 남는 자리는 사진을 흐리게 깔아 채운다. */
export function paintCrop(c: HTMLCanvasElement, img: ImageBitmap, v: View) {
  const g = c.getContext('2d')!, w = c.width, h = c.height, p = place(img, w, h, v)
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h)
  if (p.iw < w - 1 || p.ih < h - 1) {
    const t = document.createElement('canvas'), b = t.getContext('2d')!, f = place(img, 14, Math.max(4, Math.round(14 * h / w)), FILL)
    t.width = 14; t.height = Math.max(4, Math.round(14 * h / w)); b.drawImage(img, f.left, f.top, f.iw, f.ih); g.drawImage(t, 1, 1, t.width - 2, t.height - 2, 0, 0, w, h); g.fillStyle = '#fff6'; g.fillRect(0, 0, w, h)
  }
  g.drawImage(img, p.left, p.top, p.iw, p.ih)
}
