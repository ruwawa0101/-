'use client'
import { useState } from 'react'
import { youtubeId } from '@/lib/youtube'

/** 처음에는 썸네일만 불러오고, 누르면 앱 안에서 재생한다. 피드와 후기에 쓴다. */
export function YouTubePreview({ url, title = '유튜브 영상' }: { url: string; title?: string }) {
  const [play, setPlay] = useState(false)
  const id = youtubeId(url)
  if (!id) return null
  return (
    <div className="yt">
      {play ? (
        <iframe src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`} title={title}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" />
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
          <button type="button" onClick={() => setPlay(true)} aria-label={`${title} 재생`}>
            <svg viewBox="0 0 68 48" aria-hidden><rect width="68" height="48" rx="13" fill="#f03" /><path d="M27 14l18 10-18 10z" fill="#fff" /></svg>
          </button>
        </>
      )}
    </div>
  )
}
