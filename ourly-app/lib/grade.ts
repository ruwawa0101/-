/** 등급은 활동과 심사로만 정한다. 체험권은 기능만 연다. */
export const TIERS = ['새싹', '인플루언서', '인기 크리에이터', '파트너'] as const
export const NEED = { reviews1: 5, reviews2: 20, followers2: 10000 }
export const TIER_HOW = ['누구나 시작해요', `공개 후기 ${NEED.reviews1}개 이상, SNS 확인, 운영팀 심사`, `SNS 팔로워 ${NEED.followers2.toLocaleString('ko')}명 이상 또는 공개 후기 ${NEED.reviews2}개 이상, 운영팀 심사`, '인기 크리에이터 중 운영팀이 따로 골라요']
export const PERKS: Record<string, [string, string]> = { stat: ['내 글 통계', '받은 좋아요, 저장, 담아 간 수를 모아 봐요'], frame: ['프로필 테두리', '프로필 사진 테두리 색'], ask: ['문의 받기', '우리 프로필에서 문의를 받아요'], theme: ['프로필 배경 테마', '프로필과 피드의 배경색'], flag: ['점령 지도 색', '점령한 지역에 칠할 색'] }
export type Perk = { key: string; basic: boolean; tier: number; locked: boolean; ok: boolean }
export type Grade = { tier: number; until: string | null; reviews: number; can_apply: boolean; links: string[]; request: { id: string; tier: number; status: 'wait' | 'ok' | 'no'; answer: string; mine: boolean } | null; perks: Perk[] }
/** 잠긴 기능을 여는 방법 */
export const opens = (p: Pick<Perk, 'basic' | 'tier'>) => [p.basic && '체험권', `${TIERS[p.tier]} 등급`].filter(Boolean).join(' 또는 ')
/** 체험권이 끝나는 날. 서울 시간으로 본다. */
export const endDay = (at: string) => new Date(new Date(at).getTime() + 9 * 36e5).toISOString().slice(0, 10)
