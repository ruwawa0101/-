/** 회원들이 알려준 장소 특징. 가장 많이 고른 것이 보인다. price는 2인 기준. */
export type Facts = { room: 'in' | 'out' | null; price: 1 | 2 | 3 | 4 | null; park: boolean | null; pet: boolean | null; n?: number }
export const PRICES = ['', '2만 원 이하', '5만 원 이하', '10만 원 이하', '10만 원 넘음']
export const NO_FACTS: Facts = { room: null, price: null, park: null, pet: null }
export const tags = (f?: Facts | null) => f ? [f.room && (f.room === 'in' ? '실내' : '야외'), f.price && `2인 ${PRICES[f.price]}`, f.park !== null && (f.park ? '주차 돼요' : '주차 안 돼요'), f.pet !== null && (f.pet ? '반려견 돼요' : '반려견 안 돼요')].filter((x): x is string => !!x) : []
