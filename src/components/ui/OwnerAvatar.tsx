import type { CSSProperties } from 'react'
import { SHARED_MEMBER } from '../../domain/names'
import { memberTint } from './memberTint'

interface OwnerAvatarProps { member: string; members: string[]; name?: string }

/**
 * An owner's initial on the pale tint of their colour; a name outside the family is plain. What the family holds jointly
 * takes the first two members' initials in the same place. `name` is what is shown, the member by default.
 */
export function OwnerAvatar({ member, members, name = member }: OwnerAvatarProps) {
  const people = members.filter(m => m !== SHARED_MEMBER)
  if (member === SHARED_MEMBER && people.length > 1) {
    return <span className="lane__avatar lane__avatar--pair" aria-hidden="true">{people.slice(0, 2).map(m => <OwnerAvatar key={m} member={m} members={members} />)}</span>
  }
  const tint = memberTint(member, members)
  return tint === null
    ? <span className="lane__avatar" aria-hidden="true">{[...name][0]}</span>
    : <span className="lane__avatar lane__avatar--tinted" aria-hidden="true" style={{ '--tag': `var(--${tint})` } as CSSProperties}>{[...name][0]}</span>
}
