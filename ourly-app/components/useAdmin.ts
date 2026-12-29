'use client'
import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { errorText } from '@/lib/errors'
import { createClient } from '@/lib/supabase/client'

/** 운영자 화면이 함께 쓰는 불러오기와 실행. args가 바뀌면 다시 불러온다. */
export function useAdmin<T>(name: string, args = '{}') {
  const db = useMemo(() => createClient(), []), router = useRouter(), [data, setData] = useState<T | null>(null), [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, start] = useTransition()
  const load = useCallback(async () => { const { data, error } = await db.rpc(name, JSON.parse(args)); if (error) setErr(errorText(error)); else setData(data as T) }, [db, name, args])
  useEffect(() => { let gone = false; setData(null); db.rpc(name, JSON.parse(args)).then(({ data, error }) => { if (gone) return; if (error) setErr(errorText(error)); else setData(data as T) }); return () => { gone = true } }, [db, name, args])
  const run = (rpc: string, input: object, text: string, then?: () => void) => start(async () => { const { error } = await db.rpc(rpc, input); if (error) { setErr(errorText(error)); return } setErr(''); setSay(text); then?.(); await load(); router.refresh() })
  return { db, data, say, err, busy, run, load }
}
