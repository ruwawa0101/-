'use client'
import { useEffect } from 'react'
import { report } from '@/lib/error-log'

/** 화면에서 생긴 오류를 운영자에게 알린다. 누구에게 생겼는지는 보내지 않는다. */
export function ErrorLog() {
  useEffect(() => {
    const a = (e: ErrorEvent) => report(e.error ?? e.message), b = (e: PromiseRejectionEvent) => report(e.reason)
    addEventListener('error', a); addEventListener('unhandledrejection', b)
    return () => { removeEventListener('error', a); removeEventListener('unhandledrejection', b) }
  }, [])
  return null
}
