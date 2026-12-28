'use client'
import { useState } from 'react'
import { saveProfile } from '@/app/actions'
import { ANIMALS, COLORS, characterName, parseCharacter } from '@/lib/characters'
import type { Profile } from '@/lib/couple'
import { ActionForm } from './ActionForm'
import { CharacterImage } from './CharacterImage'

export function ProfileForm({ me, next, maxDate, suggested = 'peach' }: { me?: Profile; next: string; maxDate: string; suggested?: string }) {
  const [key, setKey] = useState(me?.character_key ?? suggested)
  const c = parseCharacter(key), a = c.kind === 'animal' ? c : { animal: 3, color: 3 }
  const animalKey = `animal:${a.animal}:${a.color}`
  return (
    <ActionForm action={saveProfile} label="저장하기">
      <input type="hidden" name="next" value={next} /><input type="hidden" name="character" value={key} />
      <label>이름<input name="nickname" required maxLength={10} defaultValue={me?.nickname} autoComplete="nickname" /></label>
      <label>생일 (선택)<input name="birthday" type="date" min="1900-01-01" max={maxDate} defaultValue={me?.birthday ?? ''} /></label>
      <fieldset className="pick">
        <legend>내 캐릭터</legend>
        {['peach', 'butter', animalKey].map(k => {
          const animal = k.startsWith('animal')
          return <label key={animal ? 'animal' : k}><input type="radio" name="kind" checked={animal ? c.kind === 'animal' : key === k} onChange={() => setKey(k)} /><CharacterImage value={k} />{animal ? '동물 친구들' : characterName(k)}</label>
        })}
      </fieldset>
      {c.kind === 'animal' && (
        <div className="two">
          <label>동물<select value={c.animal} onChange={e => setKey(`animal:${e.target.value}:${c.color}`)}>{ANIMALS.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
          <label>색<select value={c.color} onChange={e => setKey(`animal:${c.animal}:${e.target.value}`)}>{COLORS.map((n, i) => <option key={n} value={i}>{n}</option>)}</select></label>
        </div>
      )}
    </ActionForm>
  )
}
