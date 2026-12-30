import { createElement } from 'react'
import type { TablerIcon } from '@tabler/icons-react'
import { toneStyle, type SemanticColor } from './types'

/** sm — a notification, md — the start of a list row, lg — a confirmation window */
const SIZE = { sm: { box: 30, icon: 17 }, md: { box: 40, icon: 20 }, lg: { box: 72, icon: 36 } } as const

const DEBT = { background: 'var(--debt-16)', color: 'var(--debt-text)' }

interface AvatarProps {
  icon: TablerIcon
  /** `debt` — what is owed; the rest are the semantic colours */
  color: SemanticColor | 'debt'
  size: keyof typeof SIZE
}

/** An icon on a square tinted with the colour's pale shade. */
export function Avatar({ icon, color, size }: AvatarProps) {
  const s = SIZE[size]
  return (
    <span className="avatar" data-color={color} aria-hidden="true" style={{ ...(color === 'debt' ? DEBT : toneStyle(color)), width: s.box, height: s.box }}>
      {createElement(icon, { size: s.icon, stroke: size === 'md' ? 1.6 : 2 })}
    </span>
  )
}
