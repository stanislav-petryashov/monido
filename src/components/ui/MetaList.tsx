import { Fragment, type ReactNode } from 'react'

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
      {/* the space is not drawn (a flex container drops it) but keeps the facts apart when copied or read aloud */}
      {shown.map((item, i) => <Fragment key={i}>{i > 0 && ' '}<span>{item}</span></Fragment>)}
    </span>
  )
}
