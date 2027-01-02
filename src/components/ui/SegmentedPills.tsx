import type { ReactNode } from 'react'

export interface SegmentedPillsProps<T extends string | null> {
  overflow?: 'scroll'
  items: readonly T[]
  /** null selects the family option when present, otherwise clears the selection. */
  active: T | null
  onSelect: (value: T) => void
  ariaLabel: string
  /** The caption of an item when it differs from its value */
  label?: (item: T) => ReactNode
}

/** A switch made of pills: the active one is on --paper. One look for every period and view. */
export function SegmentedPills<T extends string | null>({ items, active, onSelect, ariaLabel, label, overflow }: SegmentedPillsProps<T>) {
  const groupClass = overflow === 'scroll' ? 'pills pills--scroll' : 'pills'
  return (
    <div className={groupClass} role="group" aria-label={ariaLabel}>
      {items.map(item => (
        <button
          key={item === null ? 'family' : 'item:' + item}
          type="button"
          className="pills__item"
          aria-pressed={item === active}
          onClick={() => onSelect(item)}
        >
          {label ? label(item) : item}
        </button>
      ))}
    </div>
  )
}
