'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Flag } from './Flag'

export function ProfileFlag({ who }: { who: string }) {
  const [say, setSay] = useState(''), router = useRouter()
  return say ? <p role="status"><b>{say}</b></p> : <Flag kind="profile" item={who} onDone={t => { setSay(t); router.refresh() }} />
}
