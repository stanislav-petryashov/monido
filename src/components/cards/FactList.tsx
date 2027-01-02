import type { ReactNode } from 'react'
import '../../styles/record-detail.css'

interface FactListProps {
  /** The list's accessible name; under a visible heading it may go without */
  label?: string
  /**
   * `note`: the line under the label; `total`: the row the others add up to; `delta`: the difference beside the figure,
   * `deltaUnder` under it, when it is not of the figure itself; `bar`: a ProgressTrack across the row
   */
  rows: { key: string; label: ReactNode; value: string; note?: ReactNode; total?: boolean; delta?: string | null; deltaUnder?: boolean; bar?: ReactNode }[]
}

/** Facts as lines: what it is on the left with its note, the figure on the right, hairlines between. Callers supply formatted figures. */
export function FactList({ label, rows }: FactListProps) {
  return (
    <dl className="fact-list" aria-label={label}>
      {rows.map(r => (
        <div key={r.key} className={r.total ? 'fact-list__row fact-list__row--total' : 'fact-list__row'}>
          <dt>{r.label}{r.note && <span className="note">{r.note}</span>}</dt>
          <dd className="num">{!r.deltaUnder && r.delta && <span className="note fact-list__delta">{r.delta}</span>}{r.value}{r.deltaUnder && r.delta && <span className="note fact-list__delta fact-list__delta--under">{r.delta}</span>}</dd>
          {r.bar && <dd className="fact-list__bar">{r.bar}</dd>}
        </div>
      ))}
    </dl>
  )
}
