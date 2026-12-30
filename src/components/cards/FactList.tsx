import type { ReactNode } from 'react'
import '../../styles/record-detail.css'

interface FactListProps {
  /** The list's accessible name; under a visible heading it may go without */
  label?: string
  /** `note`: the line under the label; `total`: the row the others add up to */
  rows: { key: string; label: ReactNode; value: string; note?: ReactNode; total?: boolean }[]
}

/** Facts as lines: what it is on the left with its note, the figure on the right, hairlines between. Callers supply formatted figures. */
export function FactList({ label, rows }: FactListProps) {
  return (
    <dl className="fact-list" aria-label={label}>
      {rows.map(r => (
        <div key={r.key} className={r.total ? 'fact-list__row fact-list__row--total' : 'fact-list__row'}>
          <dt>{r.label}{r.note && <span className="note">{r.note}</span>}</dt>
          <dd className="num">{r.value}</dd>
        </div>
      ))}
    </dl>
  )
}
