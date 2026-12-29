'use client'
import { ago } from '@/lib/dates'
import { useAdmin } from './useAdmin'

type Row = { key: string; message: string; path: string; stack: string; device: string; n: number; first_at: string; last_at: string }
/** 운영자: 회원들이 쓰다가 생긴 오류. 누구에게 생겼는지는 나오지 않는다. */
export function AdminErrors() {
  const { data, say, err, busy, run } = useAdmin<Row[]>('admin_errors')
  if (!data) return err ? <p className="err" role="alert">{err}</p> : <p className="s">불러오는 중이에요…</p>
  return <section className="card"><h2>오류</h2>{say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
    {data.length ? <><ul className="list">{data.map(r => <li key={r.key}><div className="x"><b style={{ overflowWrap: 'anywhere' }}>{r.message}</b><br /><span className="s">{r.path} · {r.device} · {r.n}번 · {ago(r.last_at)}</span>{r.stack && <details><summary className="s">자세히</summary><pre className="s err2">{r.stack}</pre></details>}</div><button type="button" disabled={busy} onClick={() => run('clear_error', { key: r.key }, '지웠어요. 또 생기면 다시 나와요.')}>확인</button></li>)}</ul><button type="button" disabled={busy} onClick={() => run('clear_error', {}, '모두 지웠어요.')}>모두 확인</button></> : <p className="s">아직 오류가 없어요.</p>}
    <p className="s">이 화면을 찍어 Claude에게 보내면 고칠 수 있어요. 같은 오류는 한 줄로 모여요.</p></section>
}
