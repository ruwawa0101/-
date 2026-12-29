'use client'
import { useEffect } from 'react'

/** 컴퓨터에서 옆으로 미는 줄(사진, 종류, 추천)을 마우스로 끌어 넘기게 한다. 휴대폰은 원래대로 손가락으로 민다. */
export function DragScroll() {
  useEffect(() => {
    let e0: HTMLElement | null = null, x = 0, left = 0, moved = false
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button) return
      const el = (e.target as Element).closest<HTMLElement>('.slides,.chips,.kinds,.ideas,.minis')
      if (!el || el.scrollWidth <= el.clientWidth + 1) return
      e0 = el; x = e.clientX; left = el.scrollLeft; moved = false
    }
    const move = (e: PointerEvent) => {
      if (!e0) return
      if (!moved && Math.abs(e.clientX - x) < 6) return
      if (!moved) { moved = true; e0.style.scrollSnapType = 'none'; e0.style.userSelect = 'none' }
      e0.scrollLeft = left - (e.clientX - x)
    }
    const up = (e: PointerEvent) => {
      const el = e0; e0 = null
      if (!el || !moved) return
      if (el.classList.contains('slides')) { const w = el.clientWidth, from = Math.round(left / w), d = x - e.clientX; el.scrollTo({ left: (Math.abs(d) > w * .15 ? from + Math.sign(d) : from) * w, behavior: 'smooth' }) }
      setTimeout(() => { el.style.scrollSnapType = ''; el.style.userSelect = '' }, 450)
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
