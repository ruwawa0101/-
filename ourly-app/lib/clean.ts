/** 주소 뒤의 값, 초대 번호, 이메일, 긴 번호처럼 사람을 알아볼 수 있는 것은 지운다. */
export const clean = (s: string) => s.replace(/\?[^\s)'"]*/g, '').replace(/\/invite\/[^\s/)'"]+/g, '/invite/*').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '*').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '*').replace(/eyJ[\w.-]+/g, '*')
