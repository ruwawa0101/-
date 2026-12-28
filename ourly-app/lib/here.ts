/** 지금 위치. 권한이 없거나 찾지 못하면 null. 오래된 위치는 쓰지 않는다. */
export const here = () => new Promise<GeolocationCoordinates | null>(ok => {
  if (!navigator.geolocation) { ok(null); return }
  navigator.geolocation.getCurrentPosition(p => ok(p.coords), () => ok(null), { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 })
})
