export const NAVER_KEY = process.env.NEXT_PUBLIC_NAVER_MAP_KEY ?? ''

export type LatLng = { lat(): number; lng(): number }
type Point = { x: number; y: number }
export type NaverMap = {
  getBounds(): { getSW(): LatLng; getNE(): LatLng }; getCenter(): LatLng; getZoom(): number
  setCenter(c: LatLng): void; setZoom(z: number, animate?: boolean): void; morph(c: LatLng, z?: number): void; fitBounds(b: object, margin?: object): void; destroy(): void
  getProjection(): { fromCoordToOffset(c: LatLng): Point; fromOffsetToCoord(p: Point): LatLng }
}
export type Marker = { setMap(m: NaverMap | null): void }
export type Maps = {
  Map: new (el: HTMLElement, o: object) => NaverMap; LatLng: new (lat: number, lng: number) => LatLng
  Point: new (x: number, y: number) => Point; Marker: new (o: object) => Marker
  Polyline: new (o: object) => Marker; LatLngBounds: new (sw: LatLng, ne: LatLng) => object
  Event: { addListener(t: object, name: string, f: () => void): unknown }
}
declare global { interface Window { naver?: { maps?: Maps }; navermap_authFailure?: () => void } }

let wait: Promise<Maps> | null = null, denied = false
const onDenied = new Set<() => void>()
/** 네이버는 지도를 그리기 시작한 뒤에 키를 거절하기도 한다. 그때 알려준다. */
export function watchDenied(f: () => void) {
  if (denied) f()
  onDenied.add(f)
  return () => { onDenied.delete(f) }
}
/** 네이버 지도를 한 번만 불러온다. 키나 주소 등록이 잘못되면 실패한다. */
export function loadNaver(): Promise<Maps> {
  if (window.naver?.maps?.Map) return Promise.resolve(window.naver.maps)
  return wait ??= new Promise<Maps>((ok, fail) => {
    const no = (m: string) => { wait = null; fail(new Error(m)) }
    window.navermap_authFailure = () => { denied = true; no('auth'); onDenied.forEach(f => f()) }
    const s = document.createElement('script')
    s.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(NAVER_KEY)}`
    s.async = true
    s.onload = () => window.naver?.maps?.Map ? ok(window.naver.maps) : no('load')
    s.onerror = () => { s.remove(); no('load') }
    document.head.append(s)
  })
}
