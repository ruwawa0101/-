'use client'
import { useEffect } from 'react'

/** 옆으로 미는 줄(사진, 종류, 추천)을 마우스로 끌어 넘기게 한다. 휴대폰에서는 사진만 맡아서, 세게 밀어도 한 장씩 넘긴다. 위아래로 미는 것은 화면 스크롤에 맡긴다(CSS의 touch-action). */
export function DragScroll() {
  useEffect(() => {
    let e0: HTMLElement | null = null, x = 0, left = 0, from = 0, t0 = 0, id = 0, moved = false, timer = 0, going: { el: HTMLElement; to: number } | null = null
    const free = (el: HTMLElement) => { el.style.scrollSnapType = ''; el.style.userSelect = '' }
    const down = (e: PointerEvent) => {
      if (e.button || !e.isPrimary) return
      const el = (e.target as Element).closest<HTMLElement>(e.pointerType === 'mouse' ? '.slides,.chips,.kinds,.ideas,.minis' : '.slides')
      if (!el || el.scrollWidth <= el.clientWidth + 1) return
      e0 = el; id = e.pointerId; x = e.clientX; left = el.scrollLeft; t0 = e.timeStamp; moved = false
      // 아직 넘어가는 중에 또 밀면, 가려던 사진에서 한 장 더 간다.
      from = going?.el === el ? going.to : Math.round(left / el.clientWidth)
    }
    const move = (e: PointerEvent) => {
      if (!e0 || e.pointerId !== id) return
      if (!moved && Math.abs(e.clientX - x) < 6) return
      if (!moved) { moved = true; if (going) { clearTimeout(timer); if (going.el !== e0) free(going.el); going = null } e0.style.scrollSnapType = 'none'; e0.style.userSelect = 'none' }
      e0.scrollLeft = left - (e.clientX - x)
    }
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return
      const el = e0; e0 = null
      if (!el || !moved) return
      if (el.classList.contains('slides')) {
        const w = el.clientWidth, d = x - e.clientX, quick = Math.abs(d) > 24 && Math.abs(d) / Math.max(1, e.timeStamp - t0) > .3
        const to = Math.max(0, Math.min(Math.round(el.scrollWidth / w) - 1, from + (e.type === 'pointerup' && (quick || Math.abs(d) > w * .15) ? Math.sign(d) : 0)))
        el.scrollTo({ left: to * w, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); going = { el, to }
      }
      clearTimeout(timer); timer = window.setTimeout(() => { free(el); going = null }, 600)
      setTimeout(() => { moved = false }, 0)
    }
    // 끌고 난 뒤에는 누른 것으로 치지 않는다.
    const click = (e: MouseEvent) => { if (moved) { e.preventDefault(); e.stopPropagation() } }
    const drag = (e: DragEvent) => { if ((e.target as Element).closest?.('.slides,.chips,.kinds,.ideas,.minis')) e.preventDefault() }
    addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('click', click, true); addEventListener('dragstart', drag)
    return () => { removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); removeEventListener('click', click, true); removeEventListener('dragstart', drag) }
  }, [])
  return null
}
