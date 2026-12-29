import { ICONS } from '@/lib/kinds'

export const CatIcon = ({ icon, size = 26 }: { icon: string; size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={(ICONS[icon] ?? ICONS.star)[1]} /></svg>
)
