import type { ReactNode } from 'react'
import '../../styles/summary-split.css'
import { ProgressTrack } from './ProgressTrack'

/** A card with the list or the picture on the left and its summary on the right; on a narrow screen the summary stands above. Without a summary it is a plain card. */
export function SummarySplit({ side, children, labelledBy }: { side: ReactNode | null; children: ReactNode; labelledBy: string }) {
  if (side === null) return <section className="card card--p" aria-labelledby={labelledBy}>{children}</section>
  return (
    <section className="card card--p summary-split" aria-labelledby={labelledBy}>
      <div className="summary-split__main">{children}</div>
      <div className="summary-split__side">{side}</div>
    </section>
  )
}

/** The one large figure of a summary: a share with its bar */
export function BigFigure({ value, label, pct }: { value: string; label: string; pct: number }) {
  return (
    <div className="big-figure">
      <span className="big-figure__value">{value}</span>
      <span className="big-figure__label">{label}</span>
      <ProgressTrack pct={pct} label={label} size="tall" />
    </div>
  )
}

/** A summary's lines: a name with a short remark under it, and its amount */
export function FactRows({ items }: { items: { label: string; note?: string | null; value: string }[] }) {
  return (
    <dl className="fact-rows">
      {items.map(({ label, note, value }) => (
        <div key={label}><dt>{label}{note && <small>{note}</small>}</dt><dd>{value}</dd></div>
      ))}
    </dl>
  )
}
