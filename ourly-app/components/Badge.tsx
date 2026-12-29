import { TIERS } from '@/lib/grade'

const COLOR = ['', '#d6406b', '#7c55c7', '#b07408']
/** 이름 옆 등급 배지. 새싹은 배지가 없다. */
export const Badge = ({ n = 0, size = 20 }: { n?: number; size?: number }) => !n ? null : (
  <svg className="bdg" viewBox="0 0 24 24" width={size} height={size} role="img" aria-label={`${TIERS[n]} 배지`}>
    {n === 1 ? <circle cx="12" cy="12" r="11" fill={COLOR[1]} /> : n === 2 ? <path d="M12 .8 15 3.600l4-.2.6 4 3.400 2.200L21.400 13.400l1 4-3.800 1.400-1.800 3.600-4-.9L12 23.400l-.8-1.900-4 .9-1.800-3.600-3.800-1.400 1-4L1 9.600l3.400-2.200.6-4 4 .2Z" fill={COLOR[2]} /> : <path d="M12 .8 21.500 4.600v7.800c0 5.400-4 8.900-9.500 10.900-5.500-2-9.500-5.500-9.500-10.900V4.600Z" fill={COLOR[3]} />}
    {n < 3 ? <path d="M7.200 12.300l3.300 3.300 6.300-6.800" fill="none" stroke="#fff" strokeWidth="2.700" strokeLinecap="round" strokeLinejoin="round" /> : <path d="M6.400 9l3 2.500L12 7.200l2.600 4.300 3-2.500-1.100 7H7.500Z" fill="#fff" />}
  </svg>
)
