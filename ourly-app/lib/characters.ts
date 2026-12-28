export const ANIMALS = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지']
export const COLORS = ['그린', '코랄', '옐로우', '아이보리', '블루']
const RE = /^(?:peach|butter|animal:(\d|1[01]):([0-4]))$/

export type Character = { kind: 'peach' } | { kind: 'butter' } | { kind: 'animal'; animal: number; color: number }
export function parseCharacter(key: string): Character {
  const m = key.match(RE)
  if (!m) return { kind: 'peach' }
  return m[1] === undefined ? { kind: key === 'butter' ? 'butter' : 'peach' } : { kind: 'animal', animal: +m[1], color: +m[2] }
}
export const isCharacterKey = (key: string) => RE.test(key)
export function characterName(key: string) {
  const c = parseCharacter(key)
  return c.kind === 'peach' ? '복숭아떡' : c.kind === 'butter' ? '버터떡' : `${COLORS[c.color]} ${ANIMALS[c.animal]}`
}
