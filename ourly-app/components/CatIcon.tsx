import type { Category } from '@/lib/place'

const PATH: Record<Category, string> = {
  음식: 'M7 3v6a2.500 2.500 0 0 0 5 0V3M9.500 11.500V21M17 21v-8h-2.500c0-4 .5-8 2.500-10v10', 카페: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2.500 2.500 0 0 1 0 5h-2M9 3v3M12.500 3v3',
  놀거리: 'M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14 7v10', 숙소: 'M3 19V6M3 15h18v4M21 15v-2a3 3 0 0 0-3-3h-7v5M7 11.500h.1',
  전시: 'M12 3a9 9 0 0 0 0 18c1.800 0 2-1.500 1.300-2.500-.8-1.200 0-2.500 1.500-2.500H17a4 4 0 0 0 4-4c0-5-4-9-9-9zM7.500 12h.1M9.500 7.500h.1M14.500 7.500h.1M17 11h.1',
  산책: 'M12 21v-6M12 3l5 6.500h-2.500L18 15H6l3.500-5.500H7z', 팝업: 'M12 5L3.500 20h17L12 5zM12 5V2.500M12 12l-4 8M12 12l4 8',
}
/** [글자색, 바탕색]. 바탕이 밝아서 어두운 화면에서도 그대로 쓴다. */
export const TONE: Record<Category, [string, string]> = {
  음식: ['#a93a29', '#fde6e2'], 카페: ['#7a4a2a', '#f8ebdd'], 놀거리: ['#0f6a5c', '#d9f4ef'], 숙소: ['#1f5a9e', '#e2eefc'], 전시: ['#5e45a3', '#ece7fb'], 산책: ['#3f6b1f', '#e6f3da'], 팝업: ['#7d5600', '#fdf0cb'],
}
export const CatIcon = ({ of, size = 26 }: { of: Category; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={PATH[of]} /></svg>
)
