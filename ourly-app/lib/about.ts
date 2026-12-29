export type About = { types: string[]; towns: string[]; shown: boolean }
export const TYPES = ['새로운 우리', '함께 사는 우리', '장거리 우리', '결혼 예정', '신혼부부', '부부', '아이와 함께', '학생', '직장인']
export const MARKS = ['왕관', '깃발', '하트', '별', '집']
export const VIBES = ['실내', '야외', '비 오는 날', '기념일', '가성비', '맛집', '사진', '조용한', '활동적인', '당일치기', '1박 이상']
/** 2인 예산(만 원) */
export const won = (n: number | null | undefined) => n === null || n === undefined ? '' : n ? `2인 약 ${n}만 원` : '돈이 안 들어요'
