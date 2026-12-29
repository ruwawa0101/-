const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ c >>> 1 : c >>> 1; return c >>> 0 })
export const crc = (b: Uint8Array) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ c >>> 8; return (c ^ 0xffffffff) >>> 0 }
/** 압축하지 않고 파일을 하나로 묶는다. 사진은 이미 압축돼 있다. */
export function zip(files: { name: string; data: Uint8Array }[], at = new Date()): Blob {
  const parts: Uint8Array[] = [], tail: Uint8Array[] = [], day = Math.max(0, at.getFullYear() - 1980) << 9 | at.getMonth() + 1 << 5 | at.getDate(), time = at.getHours() << 11 | at.getMinutes() << 5 | at.getSeconds() >> 1
  let pos = 0
  for (const f of files) {
    const name = new TextEncoder().encode(f.name), sum = crc(f.data)
    const head = (sig: number, long: boolean) => {
      const h = new Uint8Array((long ? 46 : 30) + name.length), v = new DataView(h.buffer), o = long ? 2 : 0
      v.setUint32(0, sig, true); if (long) v.setUint16(4, 20, true); v.setUint16(4 + o, 20, true); v.setUint16(6 + o, 0x800, true); v.setUint16(10 + o, time, true); v.setUint16(12 + o, day, true)
      v.setUint32(14 + o, sum, true); v.setUint32(18 + o, f.data.length, true); v.setUint32(22 + o, f.data.length, true); v.setUint16(26 + o, name.length, true)
      if (long) v.setUint32(42, pos, true); h.set(name, long ? 46 : 30); return h
    }
    const a = head(0x04034b50, false); tail.push(head(0x02014b50, true)); parts.push(a, f.data); pos += a.length + f.data.length
  }
  const size = tail.reduce((n, t) => n + t.length, 0), end = new Uint8Array(22), v = new DataView(end.buffer)
  v.setUint32(0, 0x06054b50, true); v.setUint16(8, files.length, true); v.setUint16(10, files.length, true); v.setUint32(12, size, true); v.setUint32(16, pos, true)
  return new Blob([...parts, ...tail, end] as BlobPart[], { type: 'application/zip' })
}
