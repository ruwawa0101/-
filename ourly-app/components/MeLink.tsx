'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { loadFaces, type Face } from '@/lib/look'
import { createClient } from '@/lib/supabase/client'
import { Avatar } from './Avatar'

const TOLD = 'ourly-me-told'
type Me = { uid: string; key: string; face?: Face }
let kept: { me: Me; at: number } | null = null // 화면을 옮길 때마다 깜빡이지 않게 기억한다
/** 마이로 가는 내 사진. 처음 한 번은 어디로 옮겼는지 알려준다. */
export function MeLink({ intro = false }: { intro?: boolean }) {
  const [me, setMe] = useState<Me | null>(kept?.me ?? null), [tell, setTell] = useState(false)
  useEffect(() => {
    let gone = false; try { setTell(!localStorage.getItem(TOLD)) } catch { /* 기억할 수 없으면 알리지 않는다 */ }
    ;(async () => {
      const db = createClient(), uid = (await db.auth.getSession()).data.session?.user.id
      if (!uid || (kept?.me.uid === uid && Date.now() - kept.at < 30_000)) return
      const [{ data }, faces] = await Promise.all([db.from('profiles').select('character_key').eq('id', uid).maybeSingle(), loadFaces(db, [uid], uid)])
      if (data) { kept = { at: Date.now(), me: { uid, key: data.character_key as string, face: faces[uid] } }; if (!gone) setMe(kept.me) }
    })().catch(() => {})
    return () => { gone = true }
  }, [])
  const told = () => { setTell(false); try { localStorage.setItem(TOLD, '1') } catch { /* 다음에 또 나온다 */ } }
  return <span className="melink"><Link href="/settings" aria-label="마이" onClick={told}>{me ? <Avatar value={me.key} face={me.face} /> : <span className="ava" />}</Link>
    {intro && tell && <span className="tell" role="status">마이는 여기에 있어요<button type="button" aria-label="안내 닫기" onClick={told}>×</button></span>}</span>
}
