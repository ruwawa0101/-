/** 우리 탭에 놓는 칸. 적힌 순서가 처음 순서다. */
export const HOME = [['cal', '캘린더와 오늘 일정'], ['bucket', '버킷리스트'], ['memo', '메모장'], ['kinds', '장소 종류'], ['map', '데이트 지도'], ['feed', '피드와 추억'], ['talk', '커뮤니티'], ['ideas', '오늘의 데이트 추천'], ['more', '둘이 같이']] as const
export type HomeKey = typeof HOME[number][0]
export const HOME_COOKIE = 'ourly-home'
/** 저장된 순서를 읽는다. 앞에 -가 붙으면 숨긴 칸이다. 모르는 칸은 버리고, 새로 생긴 칸은 처음 순서의 바로 앞 칸 뒤에 끼운다. */
export const readHome = (saved?: string | null): { key: HomeKey; on: boolean }[] => {
  const all = HOME.map(([k]) => k), out: { key: HomeKey; on: boolean }[] = []
  for (const s of (saved ?? '').split('.')) { const key = s.replace(/^-/, '') as HomeKey; if (all.includes(key) && !out.some(o => o.key === key)) out.push({ key, on: !s.startsWith('-') }) }
  all.forEach((key, i) => { if (!out.some(o => o.key === key)) out.splice(i ? out.findIndex(o => o.key === all[i - 1]) + 1 : 0, 0, { key, on: true }) })
  return out
}
export const writeHome = (list: { key: HomeKey; on: boolean }[]) => list.map(o => (o.on ? '' : '-') + o.key).join('.')
