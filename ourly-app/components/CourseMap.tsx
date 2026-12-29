'use client'
import { useEffect, useRef, useState } from 'react'
import { loadNaver, watchDenied, NAVER_KEY, type Maps, type Marker, type NaverMap } from '@/lib/naver'

/** 번호가 붙은 핀을 순서대로 이어 보여준다. 지도를 쓸 수 없으면 아무것도 그리지 않는다. */
export function CourseMap({ stops }: { stops: { id: string; name: string; lat: number; lng: number }[] }) {
  const box = useRef<HTMLDivElement>(null), map = useRef<NaverMap | null>(null), drawn = useRef<Marker[]>([])
  const [maps, setMaps] = useState<Maps | null>(null), [off, setOff] = useState(!NAVER_KEY)
  useEffect(() => {
    if (!NAVER_KEY) return
    let gone = false
    const stop = watchDenied(() => { if (!gone) setOff(true) })
    loadNaver().then(m => {
      if (gone || !box.current) return
      map.current = new m.Map(box.current, { center: new m.LatLng(37.5446, 127.0496), zoom: 14, minZoom: 7, mapDataControl: true, scaleControl: false })
      setMaps(m)
    }).catch(() => { if (!gone) setOff(true) })
    return () => { gone = true; stop(); map.current?.destroy(); map.current = null }
  }, [])
  const key = stops.map(s => s.id).join()
  useEffect(() => {
    const v = map.current
    if (!maps || !v) return
    drawn.current.forEach(x => x.setMap(null)); drawn.current = []
    if (!stops.length) return
    const at = stops.map(s => new maps.LatLng(s.lat, s.lng))
    if (at.length > 1) drawn.current.push(new maps.Polyline({ map: v, path: at, strokeColor: '#cf3d68', strokeWeight: 4, strokeStyle: 'shortdash', strokeOpacity: .9 }))
    at.forEach((position, i) => drawn.current.push(new maps.Marker({ map: v, position, title: `${i + 1}. ${stops[i].name}`, zIndex: 100 - i, icon: { content: `<div class="cl">${i + 1}</div>`, anchor: new maps.Point(19, 19) } })))
    if (at.length === 1) { v.setCenter(at[0]); v.setZoom(16); return }
    const la = stops.map(s => s.lat), ln = stops.map(s => s.lng)
    v.fitBounds(new maps.LatLngBounds(new maps.LatLng(Math.min(...la), Math.min(...ln)), new maps.LatLng(Math.max(...la), Math.max(...ln))), { top: 40, right: 40, bottom: 40, left: 40 })
  }, [maps, key]) // eslint-disable-line react-hooks/exhaustive-deps
  return off ? null : <div className="map small"><div className="c" ref={box} />{!maps && <div className="msg"><p>지도를 불러오는 중이에요…</p></div>}</div>
}
