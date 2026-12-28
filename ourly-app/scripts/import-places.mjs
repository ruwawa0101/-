// 공공데이터 장소 불러오기
//   살펴보기:  npm run places -- 상가정보_서울.csv --date 2026-09-30
//   실제 저장: npm run places -- 상가정보_서울.csv --date 2026-09-30 --save
import { createReadStream } from 'node:fs'
import { NEED, rows, toPlace } from './shops.mjs'

const args = process.argv.slice(2), save = args.includes('--save'), at = args.indexOf('--date'), batch = args[at + 1]
const files = args.filter((a, i) => !a.startsWith('--') && i !== at + 1)
const stop = m => { console.error(m); process.exit(1) }
if (!files.length || at < 0 || !/^\d{4}-\d{2}-\d{2}$/.test(batch ?? '')) stop('쓰는 법: npm run places -- 파일.csv --date 자료기준일(예: 2026-09-30) [--save]')

let db
if (save) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SECRET_KEY
  if (!url || !key) stop('.env.import 파일에 NEXT_PUBLIC_SUPABASE_URL과 SUPABASE_SECRET_KEY를 넣어주세요.')
  db = (await import('@supabase/supabase-js')).createClient(url, key, { auth: { persistSession: false } })
}

const count = {}, skipped = {}, regions = new Set()
let read = 0, kept = 0, pack = []
const send = async () => {
  if (!db || !pack.length) { pack = []; return }
  for (let t = 1; ; t++) {
    const { error } = await db.from('places').upsert(pack, { onConflict: 'source_id' })
    if (!error) break
    if (t === 4) stop(`저장하지 못했어요: ${error.message}\n다시 실행하면 이어서 덮어써요.`)
    await new Promise(r => setTimeout(r, 1000 * 2 ** t))
  }
  pack = []
}

for (const file of files) {
  let head
  const seen = new Set()
  for await (const r of rows(createReadStream(file, 'utf8'))) {
    if (!head) {
      head = r
      const no = NEED.filter(k => !r.includes(k))
      if (no.length) stop(`${file}: 필요한 칸이 없어요 (${no.join(', ')}). UTF-8로 저장된 원본 CSV인지 확인해주세요.`)
      continue
    }
    if (r.length < head.length) continue
    read++
    const o = Object.fromEntries(head.map((k, i) => [k, r[i]])), p = toPlace(o, batch)
    if (!p) { const k = `${o['상권업종대분류명']} > ${o['상권업종소분류명']}`; skipped[k] = (skipped[k] ?? 0) + 1; continue }
    if (seen.has(p.source_id)) continue
    seen.add(p.source_id); kept++; count[p.category] = (count[p.category] ?? 0) + 1; regions.add(p.sido); pack.push(p)
    if (pack.length === 1000) { await send(); if (save) process.stdout.write(`\r${kept.toLocaleString('ko')}곳 저장`) }
  }
  await send()
}
console.log(`\n읽은 가게 ${read.toLocaleString('ko')}곳, 쓸 장소 ${kept.toLocaleString('ko')}곳`)
console.table(count)
console.log('뺀 업종 (많은 순 15개)')
console.table(Object.fromEntries(Object.entries(skipped).sort((a, b) => b[1] - a[1]).slice(0, 15)))
if (!save) console.log('아직 저장하지 않았어요. 내용이 맞으면 --save를 붙여 다시 실행하세요.')
else if (kept) {
  const { data, error } = await db.rpc('close_missing', { batch, regions: [...regions] })
  if (error) stop(`폐업 처리를 하지 못했어요: ${error.message}`)
  console.log(`${[...regions].join(', ')}에서 이번 자료에 없는 ${data}곳을 폐업으로 바꿨어요.`)
}
