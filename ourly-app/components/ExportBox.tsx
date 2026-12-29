'use client'
import { useState } from 'react'
import { errorText } from '@/lib/errors'
import { page, type Mine } from '@/lib/export'
import { signPhotos } from '@/lib/feed'
import { createClient } from '@/lib/supabase/client'
import { zip } from '@/lib/zip'

const PER = 120 // 휴대폰 메모리가 넘치지 않게 사진을 나눠 담는다
/** 내 사진과 글을 파일 하나로 내려받는다. */
export function ExportBox() {
  const [say, setSay] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const go = async () => {
    setBusy(true); setErr(''); setSay('기록을 모으는 중이에요…')
    try {
      const db = createClient(), { data, error } = await db.rpc('export_mine')
      if (error) { setErr(errorText(error)); setSay(''); return }
      const m = data as Mine, all = m.posts.flatMap(p => p.photos.map((f, i) => ({ f, name: `photos/${p.day}_${f.split('/').pop()!.slice(0, 6)}_${i + 1}.jpg` }))), names = Object.fromEntries(all.map(x => [x.f, x.name])), parts = Math.max(1, Math.ceil(all.length / PER))
      let n = 0, miss = 0
      for (let k = 0; k < parts; k++) {
        const files: { name: string; data: Uint8Array }[] = [], group = all.slice(k * PER, k * PER + PER), urls = await signPhotos(db, group.map(x => x.f))
        for (let i = 0; i < group.length; i += 4) { await Promise.all(group.slice(i, i + 4).map(async x => { try { const r = await fetch(urls[x.f]); if (!r.ok) throw 0; files.push({ name: x.name, data: new Uint8Array(await r.arrayBuffer()) }) } catch { miss++ } n++ })); setSay(`사진 ${n} / ${all.length}장`) }
        if (!k) { files.push({ name: '내 기록.html', data: new TextEncoder().encode(page(m, names, parts)) }, { name: 'data.json', data: new TextEncoder().encode(JSON.stringify(m, null, 1)) }) }
        const a = document.createElement('a'), u = URL.createObjectURL(zip(files)); a.href = u; a.download = `Ourly_${m.at.slice(0, 10)}${parts > 1 ? `_${k + 1}` : ''}.zip`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60_000)
        if (k < parts - 1) await new Promise(r => setTimeout(r, 1500))
      }
      setSay(`내려받았어요!${parts > 1 ? ` 파일이 ${parts}개예요. 한 폴더에 풀어주세요.` : ''}${miss ? ` 사진 ${miss}장은 받지 못했어요. 다시 해보세요.` : ''}`)
    } catch { setSay(''); setErr('내려받지 못했어요. 인터넷 연결을 확인하고 다시 해주세요.') } finally { setBusy(false) }
  }
  return <section className="card" id="export"><h2>내 기록 내려받기</h2><p className="s">내가 올린 글과 사진, 후기, 다녀온 곳, 버킷리스트, 코스를 파일로 저장해요. 압축을 풀고 &lsquo;내 기록.html&rsquo;을 열면 볼 수 있어요. 상대방이 쓴 글은 들어가지 않아요.</p>{say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}<button type="button" disabled={busy} onClick={go}>{busy ? '잠시만요…' : '내려받기'}</button><p className="s">사진이 많으면 와이파이에서 받아주세요. 둘만의 기록이 들어 있으니 파일을 잘 보관해주세요.</p></section>
}
