import { COLORS, type Face } from '@/lib/look'
import { CharacterImage } from './CharacterImage'

/** 프로필 사진. 없으면 캐릭터가 나온다. */
export const Avatar = ({ value, face, big = false, joy = false }: { value: string; face?: Face; big?: boolean; joy?: boolean }) => (
  <span className={`ava ${big ? 'big2' : ''}`} style={face?.frame ? { borderColor: COLORS[face.frame], borderWidth: big ? 4 : 3 } : undefined}>{face?.url ? <img src={face.url} alt="" /> : <CharacterImage value={value} joy={joy} />}</span>
)
