import { parseCharacter } from '@/lib/characters'

export function CharacterImage({ value, joy = false }: { value: string; joy?: boolean }) {
  const c = parseCharacter(value)
  const style = c.kind === 'animal'
    ? { backgroundImage: `url(/characters/a${c.animal >> 1}.webp)`, backgroundSize: '500% 400%', backgroundPosition: `${c.color * 25}% ${((c.animal & 1) + (joy ? 2 : 0)) * 100 / 3}%` }
    : { backgroundImage: 'url(/characters/main.webp)', backgroundSize: '300% 200%', backgroundPosition: `${joy ? 50 : 0}% ${c.kind === 'butter' ? 100 : 0}%` }
  return <span className="chr" aria-hidden style={style} />
}
