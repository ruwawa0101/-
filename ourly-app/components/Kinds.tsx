'use client'
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { DEFAULTS, findKind, type Kind } from '@/lib/kinds'

const Ctx = createContext<Kind[]>(DEFAULTS)
export const Kinds = ({ list, children }: { list: Kind[]; children: ReactNode }) => <Ctx value={list}>{children}</Ctx>
/** all은 전부, shown은 새로 고를 수 있는 것, of는 열쇠로 찾기 */
export function useKinds() {
  const all = useContext(Ctx)
  return useMemo(() => ({ all, shown: all.filter(k => k.shown), of: (key: string) => findKind(all, key) }), [all])
}
