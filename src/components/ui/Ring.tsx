import { fmtPct } from '../../lib/formatters'

interface RingProps {
  /** Share, 0–100; out-of-range values are clamped, a non-finite one is 0 */
  pct: number
  /** How many arcs the ring is cut into: 40 ticks on the large one, 12 on a row's */
  segments?: number
  /** 104 — a card's figure, 44 — a row's */
  size?: 44 | 104
  /** Name for the screen reader */
  label: string
}

/** The space between two arcs, in user units (px at 1:1). */
const GAP = 4

/**
 * A ring of `segments` arcs: the first `ceil(pct / 100 * segments)` are filled, the rest are the track;
 * the figure sits in the centre. One `role="img"` named `label: figure` (its children are not read aloud); a non-finite share draws empty.
 */
export function Ring({ pct, size = 104, segments = size === 104 ? 40 : 12, label }: RingProps) {
  const clamped = Number.isFinite(pct) ? Math.min(100, Math.max(0, pct)) : 0
  const centreText = fmtPct(clamped)
  // a count-derived share (7/9 × 100) lands a hair above the whole number: the tolerance keeps the ceil at 7, not 8
  const filled = Math.min(segments, Math.max(0, Math.ceil((clamped / 100) * segments - 1e-9)))
  const stroke = size === 104 ? 12 : 6
  const half = size / 2
  const radius = half - stroke / 2
  const circumference = 2 * Math.PI * radius
  const slice = circumference / segments
  const arc = Math.max(0, slice - GAP)
  const circle = (k: number, className: string) => (
    <circle
      key={`${className}-${k}`}
      className={className}
      cx={half}
      cy={half}
      r={radius}
      fill="none"
      strokeWidth={stroke}
      strokeDasharray={`${arc} ${circumference - arc}`}
      strokeDashoffset={-k * slice}
      transform={`rotate(-90 ${half} ${half})`}
    />
  )
  const tracks = Array.from({ length: segments }, (_, k) => circle(k, 'ring__track'))
  const fills = Array.from({ length: filled }, (_, k) => circle(k, 'ring__fill'))
  return (
    <svg className={`ring ring--${size}`} width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${label}: ${centreText}`}>
      {tracks}
      {fills}
      <text className="ring__center" x={half} y={half} textAnchor="middle" dominantBaseline="central">{centreText}</text>
    </svg>
  )
}
