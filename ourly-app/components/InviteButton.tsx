'use client'
import { useState, useTransition } from 'react'
import { createInvite, type State } from '@/app/actions'

export function InviteButton({ waiting }: { waiting: boolean }) {
  const [state, set] = useState<State>({})
  const [note, setNote] = useState('')
  const [busy, start] = useTransition()
  const copy = async (url: string) => {
    try { await navigator.clipboard.writeText(url); setNote('링크를 복사했어요. 상대방에게 보내주세요.') }
    catch { setNote('아래 링크를 길게 눌러 복사해주세요.') }
  }
  const share = async (url: string) => {
    if (!navigator.share) return copy(url)
    try { await navigator.share({ title: 'Ourly', text: 'Ourly에서 우리 기록을 같이 쌓아요!', url }) }
    catch (e) { if ((e as Error).name !== 'AbortError') await copy(url) }
  }
  return (
    <div className="stack">
      {state.url ? (
        <>
          <button className="go" onClick={() => share(state.url!)}>초대 링크 보내기</button>
          <label>초대 링크<input readOnly value={state.url} onFocus={e => e.target.select()} /></label>
          <p className="s">7일 동안 한 번만 쓸 수 있어요. 상대방에게만 보내주세요.</p>
        </>
      ) : (
        <>
          <button className="go" disabled={busy} onClick={() => start(async () => set(await createInvite()))}>{busy ? '잠시만요…' : waiting ? '초대 링크 만들기' : '상대방과 연결하기'}</button>
          <p className="s">링크를 새로 만들면 전에 보낸 링크는 쓸 수 없어요.</p>
        </>
      )}
      {state.error && <p className="err" role="alert">{state.error}</p>}
      {note && <p role="status">{note}</p>}
    </div>
  )
}
