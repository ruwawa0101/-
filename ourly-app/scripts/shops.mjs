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

const FOOD = new Set(['돼지고기 구이/찜', '소고기 구이/찜', '닭/오리고기 구이/찜', '해산물 구이/찜', '곱창 전골/구이', '횟집', '국수/칼국수', '냉면/밀면', '전/부침개', '요리 주점', '경양식', '파스타/스테이크', '패밀리레스토랑', '기타 서양식 음식점',
  '일식 회/초밥', '일식 면 요리', '일식 카레/돈가스/덮밥', '기타 일식 음식점', '베트남식 전문', '기타 동남아식 전문', '분류 안된 외국식 음식점', '마라탕/훠궈', '버거', '토스트/샌드위치/샐러드'])
const CAFE = new Set(['카페', '빵/도넛', '아이스크림/빙수'])
/** 둘이 가기 어려운 곳, 성인 업소, 가게가 아닌 단체 */
const NO = /단란|유흥|성인|홀덤|포커|카지노|노래바|노래클럽|노래주점|노래빠|룸싸롱|룸살롱|가라오케|오케바|미스노래|뮤직클럽|뮤직홀|나이트|콜라텍|키스방|안마|마사지|모텔|여관|여인숙|장례|요양|병원|협회|조합|어촌계|마을회|영농|협의회|학원|유치원|어린이집|스터디|독서실|구내식당|급식|도시락|출장|PC|피시방|그외기타/i
const ART = /갤러리|미술관|박물관|뮤지엄|전시관|아트센터|아트홀/
/** 데이트 장소가 아닌 업종은 null을 돌려준다. 백반, 분식, 치킨처럼 동네마다 많은 배달·식사 업종도 뺀다. */
export function category(big, mid, small, name) {
  if (NO.test(name) || (/노래|가요/.test(name) && !name.includes('코인'))) return null
  if (FOOD.has(small)) return '음식'
  if (CAFE.has(small)) return '카페'
  if (/^(예술품 소매업|전시\/컨벤션)/.test(small)) return ART.test(name) ? '전시' : null
  if (/(미술관|박물관|뮤지엄|전시관)$/.test(name) && /^(예술|교육|시설)/.test(big)) return '전시'
  if (/^(호텔\/리조트|캠핑\/글램핑|펜션)$/.test(small)) return '숙소'
  if (/네컷|포토이즘|포토그레이|하루필름|포토시그니처|셀픽스|돈룩업/.test(name) && /사진|대여|오락/.test(small)) return '놀거리'
  if (/공방/.test(name) && /^(교육|예술|수리|소매)/.test(big)) return '놀거리'
  if (small === '볼링장') return '놀거리'
  if (small === '노래방') return name.includes('코인') ? '놀거리' : null
  if (small === '전자 게임장') return /오락실|뽑기|인형|픽업|토이|게임센터|아케이드|VR/i.test(name) ? '놀거리' : null
  if (small === '기타 오락장') return /보드|방탈출|이스케이프|롤러|오락|슬라임|만화|게임카페|퍼즐|VR|스크린야구|사격|다트|셜록|홈즈/i.test(name) ? '놀거리' : null
  if (small === '기타 오락관련 서비스업') return /테마|파크|체험|카트|레일|루지|동물|식물|수목원|전망대|브릭|농장|짚라인|집라인|패러|케이블카|스카이|아쿠아|월드/i.test(name) ? '놀거리' : null
  if (small === '수상/해양 레저업') return /요트|서핑|서프|래프팅|다이빙|다이브|카약|카누|패들|패러|투명|유람선|크루즈/.test(name) ? '놀거리' : null
  if (small === '기타 스포츠시설 운영업') return /롤러|스케이트|클라이밍|암벽|승마|양궁|서핑/.test(name) ? '놀거리' : null
  return null
}

/** 한 줄을 장소로 바꾼다. 쓸 수 없는 줄은 null. */
export function toPlace(o, batch) {
  const shop = o['상호명'].replace(/주식회사|유한회사|농업회사법인|\(주\)|㈜|\(유\)/g, ' ').replace(/\s+/g, ' ').trim(), branch = o['지점명'].trim()
  const name = (branch && !shop.includes(branch) ? `${shop} ${branch}` : shop).slice(0, 80)
  const kind = category(o['상권업종대분류명'], o['상권업종중분류명'], o['상권업종소분류명'], name)
  const lat = Number(o['위도']), lng = Number(o['경도'])
  if (!name || !kind || !o['상가업소번호'] || !(lat >= 32 && lat <= 39.5 && lng >= 124 && lng <= 132.5)) return null
  const address = o['도로명주소'].trim() || o['지번주소'].trim()
  if (!address) return null
  return { source: 'open', source_id: o['상가업소번호'], name, category: kind, address,
    sido: o['시도명'].trim(), sigungu: o['시군구명'].trim(), lat, lng, is_public: true, status: 'open', seen_on: batch }
}
