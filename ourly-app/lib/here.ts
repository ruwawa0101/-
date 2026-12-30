/** 지금 위치. 권한이 없거나 찾지 못하면 null. 오래된 위치는 쓰지 않는다. */
export const here = () => new Promise<GeolocationCoordinates | null>(ok => {
  if (!navigator.geolocation) { ok(null); return }
  navigator.geolocation.getCurrentPosition(p => ok(p.coords), () => ok(null), { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 })
})

/** 내 위치를 서버가 알 수 없게, 장소를 물을 때는 가로세로 3km쯤 되는 칸으로 넓힌 구역만 보낸다. */
const CELL = 0.03
type Box = { south: number; west: number; north: number; east: number }
export const coarse = (n: number) => +((Math.floor(n / CELL) + .5) * CELL).toFixed(3)
export const widen = (b: Box): Box => ({ south: +(Math.floor(b.south / CELL) * CELL).toFixed(2), west: +(Math.floor(b.west / CELL) * CELL).toFixed(2), north: +(Math.ceil(b.north / CELL) * CELL).toFixed(2), east: +(Math.ceil(b.east / CELL) * CELL).toFixed(2) })
export const within = (b: Box, p: { lat: number; lng: number }) => p.lat >= b.south && p.lat <= b.north && p.lng >= b.west && p.lng <= b.east
