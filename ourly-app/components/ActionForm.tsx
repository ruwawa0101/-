'use client'
import { useActionState, useState, type ReactNode } from 'react'
import type { State } from '@/app/actions'

type Props = { action: (s: State, f: FormData) => Promise<State>; label: string; children?: ReactNode; className?: string; confirm?: string; primary?: boolean }

/** 보내는 동안 다시 누를 수 없고, 되돌리기 어려운 일은 한 번 더 묻는다. */
export function ActionForm({ action, label, children, className, confirm, primary = true }: Props) {
  const [state, run, busy] = useActionState(action, {})
  const [asking, ask] = useState(false)
  return (
    <form action={run} className={className}>
      {children}
      {state.error && <p className="err" role="alert">{state.error}</p>}
      {state.ok && <p className="s" role="status">{state.ok}</p>}
      {confirm && !asking ? <button type="button" onClick={() => ask(true)}>{label}</button> : (
        <>
          {confirm && <p>{confirm}</p>}
          <div className="row">
            <button className={primary ? 'go' : ''} disabled={busy}>{busy ? '잠시만요…' : label}</button>
            {confirm && <button type="button" onClick={() => ask(false)}>취소</button>}
          </div>
        </>
      )}
    </form>
  )
}
