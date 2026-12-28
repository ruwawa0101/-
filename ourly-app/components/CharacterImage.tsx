import { parseCharacter } from '@/lib/characters'

export function CharacterImage({ value, joy = false }: { value: string; joy?: boolean }) {
  const c = parseCharacter(value)
  const style = c.kind === 'animal'
    ? { backgroundImage: `url(/characters/animals${joy ? '-joy' : ''}.webp)`, backgroundSize: '500% 1200%', backgroundPosition: `${c.color * 25}% ${(c.animal * 100) / 11}%` }
    : { backgroundImage: 'url(/characters/main.webp)', backgroundSize: '300% 200%', backgroundPosition: `${joy ? 50 : 0}% ${c.kind === 'butter' ? 100 : 0}%` }
  return <span className="chr" aria-hidden style={style} />
}
