'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { signPhotos, small, withThumbs } from '@/lib/feed'
import { nextMonth } from '@/lib/recent'
import { createClient } from '@/lib/supabase/client'

type Props = { m: string; now: string; who: string; days: number; spots: string[]; posts: number; photos: string[]; linked: boolean }
const W = 1080, H = 1350
/** 한 달 기록을 사진 한 장으로 만든다. 그림은 휴대폰 안에서만 그리고 어디에도 올리지 않는다. */
export function Recap({ m, now, who, days, spots, posts, photos, linked }: Props) {
  const router = useRouter(), db = useMemo(() => createClient(), []), box = useRef<HTMLCanvasElement>(null), [urls, setUrls] = useState<Record<string, string>>({}), [pick, setPick] = useState<string[]>(photos.slice(0, 4)), [names, setNames] = useState(true), [say, setSay] = useState(''), got = useRef<Record<string, ImageBitmap>>({}), [ready, setReady] = useState(false)
  const title = `${+m.slice(0, 4)}년 ${+m.slice(5)}월`, empty = !days && !posts && !spots.length
  useEffect(() => { if (photos.length) signPhotos(db, withThumbs(photos)).then(setUrls) }, [db, photos.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let gone = false
    const draw = async () => {
      if (photos.length && !Object.keys(urls).length) return
      await Promise.all([document.fonts.load('60px Jua', `${title}이달의 우리나 데이트간 곳기록${who}${spots.join('')}0123456789`).catch(() => null), ...pick.filter(p => !got.current[p] && urls[p]).map(async p => { try { got.current[p] = await createImageBitmap(await (await fetch(urls[p])).blob()) } catch { /* 받지 못한 사진은 빼고 그린다 */ } })])
      const logo = await new Promise<HTMLImageElement | null>(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = '/logo.webp' })
      const c = box.current?.getContext('2d'); if (gone || !c) return
      const text = (s: string, x: number, y: number, size: number, color = '#5b4046', max = W - 160, at: CanvasTextAlign = 'center') => { c.font = `${size}px Jua, sans-serif`; c.fillStyle = color; c.textAlign = at; while (c.measureText(s).width > max && [...s].length > 2) s = [...s].slice(0, -2).join('') + '…'; c.fillText(s, x, y) }
      const round = (x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r) }
      const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ffdce4'); g.addColorStop(.5, '#fff6ea'); g.addColorStop(1, '#dfe8ff'); c.fillStyle = g; c.fillRect(0, 0, W, H)
      text(title, W / 2, 130, 84, '#cf3d68'); text(names ? who : `이달의 ${linked ? '우리' : '나'}`, W / 2, 200, 44)
      const im = pick.map(p => got.current[p]).filter(Boolean), y0 = 250, h0 = im.length ? 620 : 0, gap = 16, L = 80, w0 = W - 160
      const cells: [number, number, number, number][] = im.length === 1 ? [[L, y0, w0, h0]] : im.length === 2 ? [0, 1].map(i => [L + i * (w0 + gap) / 2, y0, (w0 - gap) / 2, h0]) : im.length === 3 ? [[L, y0, w0 * .6, h0], ...[0, 1].map(i => [L + w0 * .6 + gap, y0 + i * (h0 + gap) / 2, w0 * .4 - gap, (h0 - gap) / 2] as [number, number, number, number])] : [0, 1, 2, 3].map(i => [L + i % 2 * (w0 + gap) / 2, y0 + Math.floor(i / 2) * (h0 + gap) / 2, (w0 - gap) / 2, (h0 - gap) / 2])
      im.forEach((b, i) => { const [x, y, w, h] = cells[i], k = Math.max(w / b.width, h / b.height), sw = w / k, sh = h / k; c.save(); round(x, y, w, h, 36); c.clip(); c.drawImage(b, (b.width - sw) / 2, (b.height - sh) / 2, sw, sh, x, y, w, h); c.restore() })
      const y1 = im.length ? 905 : 330, cw = (w0 - gap * 2) / 3
      ;([['데이트', `${days}일`], ['간 곳', `${spots.length}곳`], ['기록', `${posts}개`]] as const).forEach(([a, b], i) => { const x = L + i * (cw + gap); c.fillStyle = '#ffffffd9'; round(x, y1, cw, 150, 32); c.fill(); text(a, x + cw / 2, y1 + 52, 32, '#83636b'); text(b, x + cw / 2, y1 + 118, 60, '#cf3d68', cw - 20) })
      const max = im.length ? 2 : 8; spots.slice(0, max).forEach((s, i) => text(`♥ ${s}`, W / 2, y1 + 215 + i * 58, 40, '#5b4046', w0)); if (spots.length > max) text(`외 ${spots.length - max}곳`, W / 2, y1 + 215 + max * 58 - 8, 32, '#83636b')
      if (logo) { const lw = 170, lh = lw * logo.naturalHeight / logo.naturalWidth; c.drawImage(logo, (W - lw) / 2, H - lh - 28, lw, lh) }
      setReady(true)
    }
    setReady(false); draw(); return () => { gone = true }
  }, [urls, pick, names]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = (share: boolean) => box.current?.toBlob(async b => {
    if (!b) { setSay('그림을 만들지 못했어요. 다시 해주세요.'); return }
    const f = new File([b], `Ourly_${m}.png`, { type: 'image/png' })
    if (share && navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }) } catch { /* 공유를 닫은 것 */ } return }
    const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60_000); setSay('사진으로 저장했어요.')
  }, 'image/png')
  const go = (n: number) => router.replace(`/recap?m=${nextMonth(m, n)}`, { scroll: false })
  return (
    <>
      <div className="row sp"><button type="button" aria-label="이전 달" onClick={() => go(-1)}>‹</button><h2>{title}</h2><button type="button" aria-label="다음 달" disabled={m >= now} onClick={() => go(1)}>›</button></div>
      {empty ? <section className="card"><p>이달에는 아직 기록이 없어요.</p><p className="s">데이트 사진을 올리거나 다녀온 곳을 적으면 채워져요.</p></section> : <>
        <canvas ref={box} width={W} height={H} className="recap" role="img" aria-label={`${title} 데이트 ${days}일, 간 곳 ${spots.length}곳, 기록 ${posts}개`} />
        {say && <p role="status"><b>{say}</b></p>}
        <div className="two"><button type="button" className="go" disabled={!ready} onClick={() => save(true)}>공유하기</button><button type="button" disabled={!ready} onClick={() => save(false)}>사진으로 저장</button></div>
        <label className="check"><input type="checkbox" checked={names} onChange={e => setNames(e.target.checked)} />이름 넣기</label>
        {photos.length > 0 && <section className="card"><h2>넣을 사진 <span className="s">{pick.length}/4</span></h2><div className="shots">{photos.map(p => urls[p] && <button key={p} type="button" className={pick.includes(p) ? 'sel' : ''} aria-pressed={pick.includes(p)} aria-label="사진 고르기" onClick={() => setPick(v => v.includes(p) ? v.filter(x => x !== p) : v.length < 4 ? [...v, p] : v)}><img src={small(urls, p)} alt="" loading="lazy" />{pick.includes(p) && <i>{pick.indexOf(p) + 1}</i>}</button>)}</div></section>}
        <p className="s">공유하면 받은 사람도 사진과 장소 이름을 볼 수 있어요.</p></>}
    </>
  )
}
