/** 장소 카테고리. key는 바뀌지 않고, 화면에는 운영자가 정한 label이 나온다. */
export type Kind = { key: string; label: string; color: string; icon: string; timed: boolean; shown: boolean; sort: number }
const base = (key: string, color: string, icon: string, sort: number, timed = false): Kind => ({ key, label: key, color, icon, timed, shown: true, sort })
/** 목록을 불러오지 못했을 때 쓰는 기본 카테고리 */
export const DEFAULTS: Kind[] = [base('카페', '#a9714b', 'cafe', 1), base('음식', '#f07a68', 'food', 2), base('전시', '#9b7fd6', 'art', 3), base('산책', '#74b04c', 'walk', 4), base('팝업', '#e0a020', 'popup', 5, true), base('놀거리', '#2fb5a0', 'play', 6), base('숙소', '#4b8fe0', 'stay', 7)]
export const findKind = (list: Kind[], key: string): Kind => list.find(k => k.key === key) ?? { key, label: key, color: '#8a7d82', icon: 'star', timed: false, shown: false, sort: 99 }
/** 색 하나로 진한 글자색과 옅은 바탕색을 만든다. */
export const tone = (color: string) => ({ color: `color-mix(in srgb, ${color} 55%, #33191f)`, background: `color-mix(in srgb, ${color} 18%, #ffffff)` })
export const KIND_COLORS = ['#a9714b', '#f07a68', '#e86a97', '#9b7fd6', '#56659c', '#4b8fe0', '#2fb5a0', '#74b04c', '#e0a020', '#7c7480']
export const ICONS: Record<string, [string, string]> = {
  food: ['식사', 'M7 3v6a2.500 2.500 0 0 0 5 0V3M9.500 11.500V21M17 21v-8h-2.500c0-4 .5-8 2.500-10v10'], cafe: ['컵', 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2.500 2.500 0 0 1 0 5h-2M9 3v3M12.500 3v3'],
  play: ['표', 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10'], stay: ['침대', 'M3 19V6M3 15h18v4M21 15v-2a3 3 0 0 0-3-3h-7v5M7 11.500h.1'],
  art: ['팔레트', 'M12 3a9 9 0 0 0 0 18c1.800 0 2-1.500 1.300-2.500-.8-1.200 0-2.500 1.500-2.500H17a4 4 0 0 0 4-4c0-5-4-9-9-9zM7.500 12h.1M9.500 7.500h.1M14.500 7.500h.1M17 11h.1'],
  walk: ['나무', 'M12 21v-6M12 3l5 6.500h-2.500L18 15H6l3.500-5.500H7z'], popup: ['천막', 'M12 5L3.500 20h17L12 5zM12 5V2.500M12 12l-4 8M12 12l4 8'],
  shop: ['가방', 'M5 8h14l-1 12H6ZM9 10.500V7a3 3 0 0 1 6 0v3.500'], movie: ['필름', 'M4 6h16v12H4ZM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4'], sea: ['물결', 'M3 8.500c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 13.500c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 18.500c2-2 4-2 6 0s4 2 6 0 4-2 6 0'],
  camera: ['카메라', 'M4 8h4l1.500-2.500h5L16 8h4v11H4ZM12 16.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'], music: ['음표', 'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0ZM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0Z'],
  car: ['자동차', 'M4 16v-4l2-5h12l2 5v4ZM4 12h16M7 16v2.500M17 16v2.500M7.500 14h.1M16.500 14h.1'], heart: ['하트', 'M12 20C6 15.500 4 12.500 4 9a4 4 0 0 1 8-1.500A4 4 0 0 1 20 9c0 3.500-2 6.500-8 11Z'], star: ['별', 'M12 4l2.400 5 5.600.7-4.100 3.800 1.100 5.500L12 16.300 7 19l1.100-5.500L4 9.700 9.600 9Z'],
}
