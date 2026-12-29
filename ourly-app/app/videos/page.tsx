import type { Metadata } from 'next'
import { Videos } from '@/components/Videos'
import { loadUs } from '@/lib/couple'

export const metadata: Metadata = { title: '영상' }
export default async function VideosPage() { await loadUs('/videos'); return <Videos /> }
