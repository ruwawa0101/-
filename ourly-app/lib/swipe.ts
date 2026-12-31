/** 손을 뗐을 때 보여줄 사진. 짧고 빠르게 튕기거나 폭의 15%를 넘게 끌면 옆으로 한 장만 간다. d는 왼쪽으로 민 거리. */
export const nextSlide = (from: number, d: number, width: number, ms: number, count: number) => {
  const quick = Math.abs(d) > 24 && Math.abs(d) / Math.max(1, ms) > .3
  return Math.max(0, Math.min(count - 1, from + (quick || Math.abs(d) > width * .15 ? Math.sign(d) : 0)))
}
/** 처음 움직인 방향. 아직 모르면 빈칸. 비스듬하면 사진 쪽으로 친다. */
export const axisOf = (dx: number, dy: number) => Math.hypot(dx, dy) < 8 ? '' : Math.abs(dx) >= Math.abs(dy) * .8 ? 'x' : 'y'
