import type { ReactNode } from 'react'
import '../../styles/progress-track.css'
import '../../styles/record-detail.css'

export interface BarRow {
  key: string | number
  name: ReactNode
  /** The bar's length, 0 to 100 */
  pct: number
  value: string
  note?: ReactNode
  /** The row's «···» menu */
  action?: ReactNode
}

/** Amounts of one kind compared by length: the name, its bar, the figure. The bar repeats the figure, so it is not read out. */
export function BarList({ rows }: { rows: BarRow[] }) {
  return (
    <ul className="bar-list">
      {rows.map(r => (
        <li key={r.key} className="bar-list__row">
          <span className="bar-list__name">{r.name}</span>
          <span className="progress-track" aria-hidden="true"><i style={{ width: `${Math.min(100, Math.max(0, r.pct))}%` }} /></span>
          <span className="bar-list__value num">{r.value}{r.note && <span className="note">{r.note}</span>}</span>
          {r.action}
        </li>
      ))}
    </ul>
  )
}
