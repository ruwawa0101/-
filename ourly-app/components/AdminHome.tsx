'use client'
import Link from 'next/link'
import { ago, korean } from '@/lib/dates'
import { SITE_URL } from '@/lib/env'
import { TIERS } from '@/lib/grade'
import { b64 } from '@/lib/push'
import { useAdmin } from './useAdmin'

type Stats = Record<'members' | 'new_members' | 'couples' | 'posts' | 'new_posts' | 'open_posts' | 'places' | 'new_places' | 'courses' | 'reviews' | 'checkins' | 'push', number> & { days: { day: string; members: number; posts: number }[] }
/** 운영자: 앱이 어떻게 돌아가는지 숫자로 본다. */
export function AdminHome() {
  const { data: s, err } = useAdmin<Stats>('admin_stats')
  if (!s) return err ? <p className="err" role="alert">{err}</p> : <p className="s">불러오는 중이에요…</p>
  const top = Math.max(1, ...s.days.map(d => Math.max(d.members, d.posts)))
  return (
    <>
      <div className="two">{([['회원', s.members, `이번 주 +${s.new_members}`], ['연결한 우리', s.couples, `${s.members ? Math.round(s.couples * 200 / s.members) : 0}%가 연결`], ['피드 글', s.posts, `이번 주 +${s.new_posts} · 공개 ${s.open_posts}`], ['회원이 등록한 장소', s.places, `이번 주 +${s.new_places}`], ['공개 후기', s.reviews, `공개 코스 ${s.courses}개`], ['방문 인증', s.checkins, '최근 7일']] as const).map(([n, v, t]) => <div key={n} className="card" style={{ gap: 2 }}><span className="s">{n}</span><b className="big">{v.toLocaleString('ko')}</b><span className="s">{t}</span></div>)}</div>
      <section className="card"><div className="row sp"><h2>최근 7일</h2><Link className="link" href="/admin?tab=people">회원 명단 ›</Link></div><ul className="list">{s.days.map(d => <li key={d.day}><span className="s" style={{ width: 88, flex: 'none' }}>{korean(d.day)}</span><span className="x wk"><span className="bar"><i style={{ width: `${d.members / top * 100}%` }} /></span><span className="bar"><i style={{ width: `${d.posts / top * 100}%`, background: '#8fb0f2' }} /></span></span><span className="s" style={{ flex: 'none', textAlign: 'right' }}>가입 {d.members}<br />글 {d.posts}</span></li>)}</ul></section>
      <Space />
    </>
  )
}
const LIMIT = { photos: 1024 ** 3, data: 500 * 1024 ** 2 }, size = (n: number) => n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)}GB` : `${Math.round(n / 1024 ** 2)}MB`
/** 무료 요금제에서 얼마나 찼는지. 요금제를 올리면 LIMIT을 바꾼다. */
function Space() {
  const { data } = useAdmin<{ photos: number; files: number; data: number; places?: number; place_n?: number }>('admin_space')
  if (!data) return null
  const rows = [['사진', data.photos, LIMIT.photos], ['데이터', data.data, LIMIT.data]] as const, full = rows.some(([, n, max]) => n / max >= .8)
  return <section className="card"><h2>저장 공간</h2>{full && <p className="note">곧 가득 차요. 가득 차면 새 글과 사진을 올리지 못해요. 이 화면을 Claude에게 보내주세요.</p>}<ul className="list">{rows.map(([name, n, max]) => <li key={name}><span className="x"><b>{name}</b> <span className="s">{size(n)} / {size(max)} · {Math.round(n / max * 100)}%</span><span className="bar" style={{ marginTop: 6 }}><i style={{ width: `${Math.min(100, n / max * 100)}%`, background: n / max >= .8 ? '#cf3d68' : undefined }} /></span></span></li>)}</ul>{data.places !== undefined && <p>데이터 {size(data.data)} 중 <b>{size(data.places)}</b>는 미리 넣어둔 전국 장소 목록이에요. 회원 글과 기록, 기본 시스템은 {size(Math.max(0, data.data - data.places))}예요.</p>}<p className="s">사진 파일 {data.files.toLocaleString('ko')}개.{data.files >= 5 && ` 지금처럼 올리면 약 ${(Math.floor((LIMIT.photos - data.photos) / (data.photos / data.files) / 100) * 100).toLocaleString('ko')}개를 더 올릴 수 있어요.`} 무료 요금제 기준이고, 80%가 차면 운영자 알림을 보내드려요.</p></section>
}
/** 앱을 꺼도 오는 알림을 준비한다. */
export function PushKeys() {
  const { data, say, err, busy, run } = useAdmin<{ key: boolean; net: boolean; cron: boolean; people: number }>('push_ready')
  // 열쇠는 이 화면에서 만들어 바로 데이터베이스로 보낸다. 적어두거나 복사할 필요가 없다.
  const make = async () => {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']), [pub, jwk] = await Promise.all([crypto.subtle.exportKey('raw', k.publicKey), crypto.subtle.exportKey('jwk', k.privateKey)])
    run('set_push_keys', { public_key: b64(pub), private_key: jwk.d, site: SITE_URL.startsWith('https:') ? SITE_URL : location.origin }, '준비가 끝났어요. 이제 회원들이 마이에서 알림을 켤 수 있어요.')
  }
  if (!data) return err ? <p className="err" role="alert">{err}</p> : <p className="s">불러오는 중이에요…</p>
  return (
    <section className="card"><h2>휴대폰 알림</h2>{say && <p role="status"><b>{say}</b></p>}{err && <p className="err" role="alert">{err}</p>}
      {!data.net || !data.cron ? <p className="note">알림 예약이 아직 안 켜졌어요. SQL 17을 실행한 결과 화면을 확인해주세요.</p> : null}
      {data.key ? <p>준비됨 · 알림을 켠 회원 {data.people}명</p> : <><p className="s">버튼을 한 번만 누르면 앱을 꺼도 알림을 보낼 준비가 끝나요. 꼭 실제 앱 주소에서 눌러주세요.</p><button type="button" className="go" disabled={busy} onClick={make}>휴대폰 알림 준비하기</button></>}
    </section>
  )
}
const ACT: Record<string, string> = { hide: '신고된 것을 가렸어요', keep: '신고를 문제없음으로 두었어요', place_close: '닫은 곳으로 표시했어요', place_merge: '장소를 합쳤어요', place_keep: '장소 신고를 그대로 두었어요', place_dates: '팝업 끝나는 날을 바꿨어요', place_fix: '장소 정보를 고쳤어요', suspend: '정지했어요', unsuspend: '정지를 풀었어요', post_points: '글 점수를 바꿨어요', cut_points: '점수를 뺐어요', give_points: '점수를 돌려줬어요', tier: '등급을 바꿨어요', pass: '체험권', code: '체험권 코드를 만들었어요', perk: '기능 잠금을 바꿨어요', pick: '추천에 올렸어요', unpick: '추천에서 내렸어요', push_keys: '휴대폰 알림을 준비했어요' }
const KIND: Record<string, string> = { post: '글', review: '장소 후기', comment: '댓글', profile: '프로필', inquiry: '문의', course: '코스', course_review: '코스 후기', talk: '커뮤니티 글', talk_note: '커뮤니티 댓글' }
type Row = { id: number; who: string | null; action: string; target: string; note: string; at: string }
const more = (r: Row) => r.action === 'tier' ? TIERS[+r.note] : r.action === 'pass' ? +r.note ? `${r.note}일 줬어요` : '끝냈어요' : ['post_points', 'perk'].includes(r.action) ? (r.note || r.target) === 'true' ? '켬' : '끔' : /^[0-9a-f-]{36}$/.test(r.note) ? '한 곳' : r.action === 'pick' || r.action === 'unpick' ? KIND[r.note.split(' ')[0]] ?? '' : r.note
export function AdminLog() {
  const { data, err } = useAdmin<Row[]>('admin_history')
  if (!data) return err ? <p className="err" role="alert">{err}</p> : <p className="s">불러오는 중이에요…</p>
  return <section className="card"><h2>처리 기록</h2>{data.length ? <ul className="list">{data.map(r => { const t = r.target.split(' ')[0]; return <li key={r.id}><span className="x"><b>{ACT[r.action] ?? r.action}</b><br /><span className="s">{[['true', 'false'].includes(t) ? '' : KIND[t] ?? r.target, more(r)].filter(Boolean).join(' · ')}</span></span><span className="s" style={{ textAlign: 'right' }}>{r.who ?? '떠난 운영자'}<br />{ago(r.at)}</span></li> })}</ul> : <p className="s">아직 기록이 없어요.</p>}<p className="s">최근 100개가 보여요.</p></section>
}
