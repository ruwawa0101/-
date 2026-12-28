'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { FILL, hold, MAX_ZOOM, paintCrop, whole, type View } from '@/lib/crop'

type Props = { src: Blob | string; first?: View; width: number; height: number; round?: boolean; onDone: (blob: Blob, view: View) => void; onClose: () => void }
/** 사진을 끌어 위치를, 두 손가락이나 막대로 크기를 맞춘다. */
export function Cropper({ src, first = FILL, width, height, round = false, onDone, onClose }: Props) {
  const box = useRef<HTMLDialogElement>(null), canvas = useRef<HTMLCanvasElement>(null), [img, setImg] = useState<ImageBitmap | null>(null), [v, setV] = useState(first), [err, setErr] = useState(''), [busy, setBusy] = useState(false), hands = useRef(new Map<number, { x: number; y: number }>())
  useEffect(() => { box.current?.showModal() }, [])
  useEffect(() => {
    let gone = false, made: ImageBitmap | null = null
    const read = async () => { const b = typeof src === 'string' ? await fetch(src).then(r => { if (!r.ok) throw new Error('photo'); return r.blob() }) : src; return createImageBitmap(b, { imageOrientation: 'from-image' }) }
    read().then(i => { if (gone) i.close(); else { made = i; setImg(i); setV(o => hold(i, width, height, o)) } }, () => { if (!gone) setErr('사진을 열지 못했어요. 사진을 빼고 다시 골라주세요.') })
    return () => { gone = true; made?.close() }
  }, [src, width, height])
  useEffect(() => { if (img && canvas.current) paintCrop(canvas.current, img, v) }, [img, v])
  const change = useCallback((f: (o: View) => View) => { if (img) setV(o => hold(img, width, height, f(o))) }, [img, width, height])
  // 틀의 한 점(cx, cy는 가운데가 0)을 그대로 두고 k배로 키운다.
  const scale = useCallback((k: number, cx = 0, cy = 0) => change(o => { const s = Math.min(MAX_ZOOM, Math.max(img ? whole(img, width, height) : 1, o.s * k)), r = s / o.s; return { s, x: cx + (o.x - cx) * r, y: cy + (o.y - cy) * r } }), [change, img, width, height])
  useEffect(() => {
    const c = canvas.current
    if (!c) return
    const wheel = (e: WheelEvent) => { e.preventDefault(); const r = c.getBoundingClientRect(); scale(Math.exp(-e.deltaY / 500), (e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5) }
    c.addEventListener('wheel', wheel, { passive: false })
    return () => c.removeEventListener('wheel', wheel)
  }, [scale])
  const move = (e: React.PointerEvent) => {
    const me = hands.current.get(e.pointerId), r = canvas.current!.getBoundingClientRect()
    if (!me) return
    const to = { x: e.clientX, y: e.clientY }, other = [...hands.current].find(([id]) => id !== e.pointerId)?.[1], half = other ? 2 : 1
    hands.current.set(e.pointerId, to)
    if (other) scale(Math.hypot(to.x - other.x, to.y - other.y) / (Math.hypot(me.x - other.x, me.y - other.y) || 1), ((to.x + other.x) / 2 - r.left) / r.width - .5, ((to.y + other.y) / 2 - r.top) / r.height - .5)
    change(o => ({ ...o, x: o.x + (to.x - me.x) / r.width / half, y: o.y + (to.y - me.y) / r.height / half }))
  }
  const up = (e: React.PointerEvent) => { hands.current.delete(e.pointerId) }
  const key = (e: React.KeyboardEvent) => { const d = ({ ArrowLeft: [-.02, 0], ArrowRight: [.02, 0], ArrowUp: [0, -.02], ArrowDown: [0, .02] } as Record<string, number[]>)[e.key]; if (d) { e.preventDefault(); change(o => ({ ...o, x: o.x + d[0], y: o.y + d[1] })) } }
  const done = () => {
    setBusy(true)
    const c = document.createElement('canvas'); c.width = width; c.height = height
    paintCrop(c, img!, v)
    c.toBlob(b => { if (b) onDone(b, v); else { setErr('사진을 저장하지 못했어요. 다시 눌러주세요.'); setBusy(false) } }, 'image/jpeg', .86)
  }
  const least = img ? whole(img, width, height) : 1
  return (
    <dialog className="sheet crop" ref={box} aria-label="사진 크기와 위치 맞추기" onCancel={e => { e.preventDefault(); onClose() }}><div>
      <div><h2>크기와 위치 맞추기</h2><p className="s">사진을 끌어 옮기고, 두 손가락이나 아래 막대로 크기를 바꿔요.</p></div>
      <div className={`frame ${round ? 'round' : ''}`}><canvas ref={canvas} width={width / 2} height={height / 2} tabIndex={0} role="img" aria-label="맞추는 중인 사진. 방향키로도 옮길 수 있어요." onKeyDown={key} style={{ aspectRatio: `${width}/${height}` }}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); hands.current.set(e.pointerId, { x: e.clientX, y: e.clientY }) }} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />{!img && !err && <p className="s">사진을 여는 중이에요…</p>}</div>
      {err && <p className="err" role="alert">{err}</p>}
      <label>크기<input type="range" min={Math.log(least)} max={Math.log(MAX_ZOOM)} step="any" value={Math.log(v.s)} disabled={!img} onChange={e => scale(Math.exp(+e.target.value) / v.s)} /></label>
      <div className="two"><button type="button" disabled={!img} onClick={() => change(() => FILL)}>꽉 채우기</button><button type="button" disabled={!img} onClick={() => change(() => ({ s: least, x: 0, y: 0 }))}>사진 전체 보이기</button></div>
      <div className="row"><button type="button" className="go" style={{ flex: 1 }} disabled={!img || busy} onClick={done}>{busy ? '잠시만요…' : '이대로 하기'}</button><button type="button" onClick={onClose}>취소</button></div></div></dialog>
  )
}
