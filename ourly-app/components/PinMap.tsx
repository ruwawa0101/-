'use client'
import { useEffect, useRef, useState } from 'react'
import { loadNaver, watchDenied, NAVER_KEY, type Maps, type NaverMap } from '@/lib/naver'

type At = { lat: number; lng: number }
/** 가운데 핀으로 자리를 고르는 지도. to가 바뀌면 그 자리로 옮긴다. */
export function PinMap({ to, onChange }: { to: At | null; onChange: (at: At) => void }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<NaverMap | null>(null), change = useRef(onChange), [maps, setMaps] = useState<Maps | null>(null), [off, setOff] = useState(!NAVER_KEY)
  useEffect(() => { change.current = onChange })
  useEffect(() => {
    if (!NAVER_KEY) return
    let gone = false
    const stop = watchDenied(() => { if (!gone) setOff(true) })
    loadNaver().then(m => {
      if (gone || !box.current) return
      const v = map.current = new m.Map(box.current, { center: new m.LatLng(37.5446, 127.0496), zoom: 16, minZoom: 7, mapDataControl: true, scaleControl: false })
      m.Event.addListener(v, 'idle', () => { const c = v.getCenter(); change.current({ lat: c.lat(), lng: c.lng() }) })
      setMaps(m)
    }).catch(() => { if (!gone) setOff(true) })
    return () => { gone = true; stop(); map.current?.destroy(); map.current = null }
  }, [])
  useEffect(() => { if (maps && to && map.current) { map.current.setCenter(new maps.LatLng(to.lat, to.lng)); map.current.setZoom(18) } }, [maps, to])
  return off ? <p className="err">지도를 불러오지 못했어요.</p> : <div className="map small"><div className="c" ref={box} />{maps ? <svg className="aim" width="40" height="50" viewBox="0 0 32 40" aria-hidden="true"><path d="M16 39C10 32 2 26 2 16a14 14 0 0 1 28 0c0 10-8 16-14 23Z" fill="#cf3d68" stroke="#fff" strokeWidth="2.500" /><circle cx="16" cy="16" r="5" fill="#fff" /></svg> : <div className="msg"><p>지도를 불러오는 중이에요…</p></div>}</div>
}
