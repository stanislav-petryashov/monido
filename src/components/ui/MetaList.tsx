import type { ReactNode } from 'react'

interface MetaListProps {
  /** The facts in order; empty ones (null, false, '') are left out */
  items: ReactNode[]
  className?: string
}

/** Short facts about one thing (a currency, a type, a status) side by side, parted by space, not by a dot. */
export function MetaList({ items, className }: MetaListProps) {
  const shown = items.filter(item => item !== null && item !== undefined && item !== false && item !== '')
  return (
    <span className={className ? `meta-list ${className}` : 'meta-list'}>
      {shown.map((item, i) => <span key={i}>{item}</span>)}
    </span>
  )
}
