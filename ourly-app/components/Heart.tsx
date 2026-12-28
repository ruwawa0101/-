import type { Fill } from '@/lib/bucket'

const D = 'M24 42C10 31 4 24 4 15.500 4 9 9 5 14.500 5 18.500 5 22 7.200 24 11 26 7.200 29.500 5 33.500 5 39 5 44 9 44 15.500 44 24 38 31 24 42Z'
/** 왼쪽은 나, 오른쪽은 상대방. 둘 다 남기면 꽉 찬다. */
export const Heart = ({ state, size = 46 }: { state: Fill; size?: number }) => (
  <svg className="heart" viewBox="0 0 48 46" width={size} height={size * .96} aria-hidden="true">
    <path d={D} fill="#fff1f3" />
    {(state === 1 || state === 2) && <path d={D} fill="#ee7f9d" style={{ clipPath: 'inset(0 50% 0 0)' }} />}
    {(state === 2 || state === 3) && <path d={D} fill={state === 2 ? '#ee7f9d' : '#f5c04f'} style={{ clipPath: 'inset(0 0 0 50%)' }} />}
    <path d={D} fill="none" stroke={state ? '#cf3d68' : '#e3b3bf'} strokeWidth="2.500" strokeLinejoin="round" strokeDasharray={state ? undefined : '4 4'} />
    {state === 2 && <path d="M15 23l6.500 6.500L34 17" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
  </svg>
)
