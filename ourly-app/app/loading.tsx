/** 다음 화면이 준비되는 동안 바로 보여주는 빈 틀. */
export default function Loading() {
  return <main className="wait" aria-busy="true" aria-label="불러오는 중"><span style={{ width: '45%', height: 34 }} /><span style={{ height: 120 }} /><span style={{ height: 200 }} /><span style={{ height: 90 }} /></main>
}
