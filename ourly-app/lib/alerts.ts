import { korean, upcoming } from './dates.ts'
import { TIERS } from './grade.ts'

export type Alert = { kind: string; at: string; who: string | null; n: number; ref: string | null; title: string | null; fresh: boolean }
/** 일정까지 남은 분 */
const SOON: Record<number, string> = { 10080: '일주일 뒤', 4320: '3일 뒤', 1440: '내일', 180: '3시간 뒤', 60: '1시간 뒤', 30: '30분 뒤', 0: '오늘' }
/** 운영자에게만 오는 알림. 데이터베이스의 push_group과 같은 목록이다. */
export const forAdmin = (a: Alert) => a.kind.startsWith('adm_') || ['feedback_ask', 'report_ask', 'place_ask', 'place_report_ask', 'tier_ask', 'space'].includes(a.kind)
/** 앱 안 알림과 휴대폰 알림이 같은 문구를 쓴다. [문구, 열 화면] */
export const line = (a: Alert): [string, string] => ({
  like: [`${a.who}님${a.n > 1 ? ` 외 ${a.n - 1}명` : ''}이 내 글을 좋아해요`, `/feed?id=${a.ref}`], comment: [`${a.who}님이 댓글을 남겼어요: ${a.title}`, `/feed?id=${a.ref}`], follow: [`${a.who}님이 나를 팔로우해요`, `/member?id=${a.ref}`],
  wait: [`${a.who}님의 글이 공개 승인을 기다려요`, `/feed?id=${a.ref}`], wait_review: [`${a.who}님이 쓴 '${a.title}' 후기가 공개 승인을 기다려요`, `/map?id=${a.ref}`], partner_post: [`${a.who}님이 새 사진을 올렸어요${a.title ? `: ${a.title}` : ''}`, `/feed?id=${a.ref}`],
  place_ok: [`요청한 '${a.title}'이(가) 지도에 추가됐어요`, a.ref ? `/map?id=${a.ref}` : '/map'], place_no: [`요청한 '${a.title}'을(를) 추가하지 못했어요`, '/settings#help'], place_ask: [`${a.who}님이 장소 추가를 요청했어요: ${a.title}`, '/admin?tab=asks'],
  inquiry: [`${a.who}님이 문의를 보냈어요: ${a.title}`, `/member?id=${a.ref}&tab=ask`], inquiry_reply: [`${a.who}에서 답장이 왔어요: ${a.title}`, `/member?id=${a.ref}&tab=ask`],
  todo_new: [`${a.who}님이 버킷에 '${a.title}'을(를) 담았어요`, `/bucket?id=${a.ref}`], todo_done: [`${a.who}님이 '${a.title}'을(를) 했어요`, `/bucket?id=${a.ref}`], bucket_new: [`${a.who}님이 '${a.title}'을(를) 버킷에 담았어요`, `/bucket?id=${a.ref}`],
  course_like: [`${a.who}님${a.n > 1 ? ` 외 ${a.n - 1}명` : ''}이 '${a.title}' 코스를 좋아해요`, `/courses?pub=${a.ref}`], course_review: [`${a.who}님이 '${a.title}' 코스에 후기를 남겼어요`, `/courses?pub=${a.ref}`], course_wait: [`'${a.title}' 코스가 공개 승인을 기다려요`, `/courses?id=${a.ref}`],
  tier: [`축하해요! ${TIERS[a.n]} 등급이 됐어요`, '/grade'], tier_no: [`등급 신청이 통과하지 못했어요: ${a.title}`, '/grade'], pass: [`체험권을 받았어요. ${a.title && korean(a.title)}까지 쓸 수 있어요`, '/grade'], tier_ask: [`${a.who}님이 등급을 신청했어요`, '/admin?tab=grades'],
  reply: [`${a.who}님이 내 댓글에 답글을 남겼어요: ${a.title}`, `/feed?id=${a.ref}`], rejoin: [`${a.who}님이 다시 연결하자고 했어요`, '/settings#link'], try: ['알림이 잘 와요! 앱을 꺼도 새 소식을 알려드릴게요.', '/alerts'],
  notice: [`공지: ${a.title}`, '/help'], feedback: [`보낸 요청에 답이 왔어요${a.title ? `: ${a.title}` : ''}`, '/help?tab=ask'], feedback_ask: [`${a.who}님의 요청: ${a.title}`, '/admin?tab=notices'], report_ask: [`확인할 신고가 ${a.n}개 있어요`, '/admin?tab=reports'], place_report_ask: [`확인할 장소 정보 신고가 ${a.n}개 있어요`, '/admin?tab=places'], stopped: [`공개 활동이 정지됐어요: ${a.title}`, '/help?tab=ask'],
  plan: [`${SOON[a.n] ?? '곧'}: ${a.title}`, `/calendar?plan=${a.ref}`], plan_done: [`'${a.title}' 잘 다녀왔나요? 사진을 남겨보세요`, `/feed?new=1&plan=${a.ref}`], plan_new: [`${a.who}님이 일정을 잡았어요: ${a.title}`, `/calendar?plan=${a.ref}`], plan_edit: [`${a.who}님이 일정을 바꿨어요: ${a.title}`, `/calendar?plan=${a.ref}`], plan_off: [`${a.who}님이 일정을 취소했어요: ${a.title}`, '/calendar'],
  trip_new: [`${a.who}님이 여행을 잡았어요: ${a.title}`, `/calendar?trip=${a.ref}`], trip_edit: [`${a.who}님이 여행을 바꿨어요: ${a.title}`, `/calendar?trip=${a.ref}`], trip_soon: [`내일: ${a.title} 🧳 준비물을 확인해보세요`, `/calendar?trip=${a.ref}`],
  share_soon: [`내일 오전 10시에 '${a.title?.slice(10)}' 코스가 공개돼요`, `/calendar?day=${a.title?.slice(0, 10)}`], share_open: [`'${a.title}' 코스가 공개됐어요`, `/courses?id=${a.ref}`], share_short: [`공개할 장소가 2곳이 안 돼서 '${a.title?.slice(10)}' 코스를 공개하지 않았어요`, `/calendar?day=${a.title?.slice(0, 10)}`],
  talk_note: [`${a.who}님${a.n > 1 ? ` 외 댓글 ${a.n - 1}개` : '이 댓글을 남겼어요'}: ${a.title}`, `/talk?id=${a.ref}`], talk_reply: [`${a.who}님이 내 댓글에 답했어요: ${a.title}`, `/talk?id=${a.ref}`], talk_end: [`투표가 끝났어요 (${a.n}명 참여): ${a.title}`, `/talk?id=${a.ref}`],
  adm_join: [`${a.who}님${a.n > 1 ? ` 외 ${a.n - 1}명` : ''}이 가입했어요`, '/admin?tab=people'], adm_couple: [`${a.who} 커플${a.n > 1 ? ` 외 ${a.n - 1}쌍` : ''}이 연결했어요`, '/admin?tab=people&which=couples'], adm_error: [`앱에서 새 오류가 ${a.n}개 생겼어요: ${a.title}`, '/admin?tab=errors'],
  opened: [`예약한 글이 공개됐어요${a.title ? `: ${a.title}` : ''}`, `/feed?id=${a.ref}`],
  nudge: [`👉 ${a.who}님이 콕! '${a.title}' 같이 채워요`, `/bucket?id=${a.ref}`], space: [`무료 저장 공간이 ${a.n}% 찼어요`, '/admin?tab=home'],
  bucket: [`${a.who}님이 '${a.title}' 버킷 후기를 남겼어요`, `/map?id=${a.ref}`], rep: [`${a.who}님이 대표자를 바꾸자고 했어요`, '/settings#link'], won: [`${a.title} 점령에 성공했어요!`, '/territory'], lost: [`다른 회원이 ${a.title}의 새 주인이 됐어요`, '/territory'],
} as Record<string, [string, string]>)[a.kind] ?? ['새 소식이 있어요', '/']

export type Days = { at?: number[]; goals?: { id: string; title: string; day: string; done: boolean }[]; since: string | null; wed?: string | null; people: { nickname: string; birthday: string | null }[]; events: { id: string; title: string; on_date: string; yearly: boolean }[]; courses: { id: string; title: string; on_date: string }[]; popups: { id: string; name: string; left: number }[] }
export type Load = { subs: { id: string; endpoint: string; p256dh: string; auth: string }[]; quiet: boolean; list?: Alert[]; days?: Days }
export type Note = { body: string; url: string }
export const popupLine = (p: { name: string; left: number }) => p.left ? `저장한 팝업 '${p.name}'이(가) ${p.left}일 뒤에 끝나요` : `저장한 팝업 '${p.name}'이(가) 오늘 끝나요`
const WHEN: Record<number, string> = { 7: '일주일 뒤', 3: '3일 뒤', 1: '내일', 0: '오늘' }
/** 휴대폰에 보낼 알림. 한꺼번에 많으면 하나로 묶고, 내용 숨기기를 켰으면 무슨 일인지 적지 않는다. */
export function notes(l: Load, today: string): Note[] {
  const all: Note[] = [...(l.list ?? []).map(a => { const [body, url] = line(a); return { body, url } }),
    ...(l.days ? [...upcoming(l.days, today).filter(e => (l.days!.at ?? [7, 1, 0]).includes(e.left)).map(e => ({ body: `${WHEN[e.left] ?? `${e.left}일 뒤`}: ${e.title}`, url: e.course ? `/courses?id=${e.course}` : e.bucket ? `/bucket?id=${e.bucket}` : '/calendar' })), ...l.days.popups.filter(p => [3, 0].includes(p.left)).map(p => ({ body: popupLine(p), url: `/map?id=${p.id}` }))] : [])]
  if (!all.length) return []
  if (l.quiet) return [{ body: '새 소식이 있어요', url: '/alerts' }]
  return all.length > 3 ? [{ body: `${all.at(-1)!.body} 외 ${all.length - 1}개`, url: '/alerts' }] : all
}
