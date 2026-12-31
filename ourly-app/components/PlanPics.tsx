'use client'
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react'
import { shrink, signPhotos, small, thumb, withThumbs } from '@/lib/feed'
import { createClient } from '@/lib/supabase/client'

export const MAX_TIX = 5
export type Tix = { path?: string; blob?: Blob; url: string }
/** 일정에 붙일 사진 고르기. 저장할 때 올린다. */
export function PlanPics({ value, onChange, linked, disabled }: { value: Tix[]; onChange: (v: Tix[]) => void; linked: boolean; disabled: boolean }) {
  const db = useMemo(() => createClient(), []), file = useRef<HTMLInputElement>(null), made = useRef<string[]>([]), [urls, setUrls] = useState<Record<string, string>>({}), [say, setSay] = useState('')
  useEffect(() => { const l = value.flatMap(t => t.path ?? []); if (l.length) signPhotos(db, withThumbs(l)).then(setUrls).catch(() => {}); return () => made.current.forEach(u => URL.revokeObjectURL(u)) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const add = async (e: ChangeEvent<HTMLInputElement>) => {
    const all = [...e.target.files ?? []], list = all.slice(0, MAX_TIX - value.length), out: Tix[] = []
    e.target.value = ''; setSay('사진 준비 중…'); let bad = false
    // 표의 글자와 QR코드가 뭉개지지 않게 피드 사진보다 크게 남긴다.
    for (const f of list) try { const blob = await shrink(f, 2200), url = URL.createObjectURL(blob); made.current.push(url); out.push({ blob, url }) } catch { bad = true }
    onChange([...value, ...out]); setSay(bad ? '열 수 없는 사진이 있어요. 화면을 캡처해서 올려보세요.' : all.length > list.length ? `사진은 ${MAX_TIX}장까지 붙일 수 있어요.` : '')
  }
  return <div className="stack" style={{ gap: 8 }}><b>예매 내역, 표 사진 (선택)</b>
    <div className="tix">{value.map((t, i) => <span key={t.path ?? t.url}><img src={t.path ? small(urls, t.path) : t.url} alt={`붙인 사진 ${i + 1}`} /><button type="button" className="off" aria-label={`붙인 사진 ${i + 1} 빼기`} disabled={disabled} onClick={() => onChange(value.filter(x => x !== t))}>×</button></span>)}
      {value.length < MAX_TIX && <button type="button" className="plus" disabled={disabled} aria-label="사진 붙이기" onClick={() => file.current?.click()}>+</button>}</div>
    <input ref={file} type="file" accept="image/*" multiple hidden onChange={add} />
    <p className="s" role={say ? 'status' : undefined}>{say || `영화표나 기차표를 캡처해서 붙여보세요. ${linked ? '우리 둘만' : '나만'} 볼 수 있고, 코스를 공개해도 나오지 않아요.`}</p></div>
}
/** 새로 고른 사진을 올리고 이름을 돌려준다. sent에는 방금 올린 파일이 담긴다. */
export async function sendTix(uid: string, list: Tix[], sent: string[]) {
  const box = createClient().storage.from('photos'), o = { contentType: 'image/jpeg', cacheControl: '31536000' }, out: string[] = []
  for (const t of list) {
    if (t.path) { out.push(t.path); continue }
    const path = `${uid}/plan_${crypto.randomUUID()}.jpg`, { error } = await box.upload(path, t.blob!, o)
    if (error) throw new Error('사진을 올리지 못했어요. 인터넷 연결을 확인하고 다시 눌러주세요.')
    sent.push(path); out.push(path)
    try { const r = await box.upload(thumb(path), await shrink(t.blob!, 480), o); if (!r.error) sent.push(thumb(path)) } catch { /* 작은 사진이 없으면 큰 사진을 보여준다 */ }
  }
  return out
}
