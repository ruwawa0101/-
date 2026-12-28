// 소상공인시장진흥공단 상가(상권)정보 CSV를 Ourly 장소로 바꾸는 규칙
/** 따옴표와 줄바꿈이 섞인 CSV를 한 줄씩 읽는다. */
export async function* rows(chunks) {
  let row = [], cell = '', quoted = false, after = false
  for await (const chunk of chunks) for (const c of chunk) {
    if (quoted) {
      if (after) { after = false; if (c === '"') { cell += c; continue } quoted = false } // 닫는 따옴표였다
      else if (c === '"') { after = true; continue } else { cell += c; continue }
    }
    if (c === '"' && !cell) quoted = true
    else if (c === ',') { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); cell = ''; yield row; row = [] }
    else if (c !== '\r' && c !== '\uFEFF') cell += c
  }
  if (cell || row.length) { row.push(cell); yield row }
}

export const NEED = ['상가업소번호', '상호명', '지점명', '상권업종대분류명', '상권업종중분류명', '상권업종소분류명', '시도명', '시군구명', '지번주소', '도로명주소', '경도', '위도']

/** 데이트 장소가 아닌 업종은 null을 돌려준다. */
export function category(big, mid, small, name) {
  if (/박물관|미술관|갤러리|전시관/.test(name + small)) return '전시'
  if (big.startsWith('음식')) {
    if (/유흥|구내식당|출장|급식|이동/.test(mid + small)) return null
    return /카페|커피|빵|도넛|제과|아이스크림|빙수|떡|디저트|비알코올/.test(small + mid) ? '카페' : '음식'
  }
  if (big.startsWith('숙박')) return /호텔|리조트|펜션|민박|캠핑|게스트/.test(small + name) ? '숙소' : null
  if (big.startsWith('예술') || big.startsWith('관광') || big.startsWith('스포츠'))
    return /볼링|노래|오락|게임|방탈출|테마|유원|놀이|공방|스케이트|클라이밍|양궁|사격|수족관|동물원|식물원/.test(small + name) ? '놀거리' : null
  return null
}

/** 한 줄을 장소로 바꾼다. 쓸 수 없는 줄은 null. */
export function toPlace(o, batch) {
  const shop = o['상호명'].trim(), branch = o['지점명'].trim()
  const name = (branch && !shop.includes(branch) ? `${shop} ${branch}` : shop).slice(0, 80)
  const kind = category(o['상권업종대분류명'], o['상권업종중분류명'], o['상권업종소분류명'], name)
  const lat = Number(o['위도']), lng = Number(o['경도'])
  if (!name || !kind || !o['상가업소번호'] || !(lat >= 32 && lat <= 39.5 && lng >= 124 && lng <= 132.5)) return null
  return { source: 'open', source_id: o['상가업소번호'], name, category: kind, address: o['도로명주소'].trim() || o['지번주소'].trim(),
    sido: o['시도명'].trim(), sigungu: o['시군구명'].trim(), lat, lng, is_public: true, status: 'open', seen_on: batch }
}
