/** 메모. 체크리스트에서 끝낸 줄은 '✓ '로 시작한다. */
export type Memo = { id: string; title?: string; body: string; checklist: boolean; pinned: boolean; color: number; ver: number; shared: boolean; mine: boolean; who: string | null; me: boolean; at: string }
export const MEMO_COLORS = [[0, '기본'], [1, '분홍'], [2, '노랑'], [3, '초록'], [4, '파랑']] as const
export const MEMO_MAX = 2000
/** 빈 줄도 번호에 들어간다. n은 1부터 센다. */
export const lines = (body: string) => body.split('\n').map((t, i) => ({ n: i + 1, text: t.replace(/^✓ /, ''), done: t.startsWith('✓ ') })).filter(l => l.text.trim())
/** 홈에 보여줄 한 줄. 제목이 있으면 제목, 체크리스트는 남은 것 중 첫 줄이다. */
export const headline = (m: Memo) => { if (m.title) return m.title; const l = lines(m.body); return (m.checklist && l.find(x => !x.done) || l[0])?.text.trim() ?? '' }
