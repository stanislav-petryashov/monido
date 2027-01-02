import { roundTo } from '../../domain/fx'
import '../../styles/progress-track.css'

interface ProgressTrackProps {
  pct: number
  label: string
  valueText?: string
  size?: 'compact' | 'tall'
  /** `past`: a grey fill, an amount to compare and not progress */
  tone?: 'primary' | 'past'
  /** A mark across the track, % of it: what the value is compared with; `valueText` says it, also as the tooltip */
  tick?: number | null
  /** The mark's words under it, when nothing else on the screen says what it is */
  tickLabel?: string | null
  className?: string
}

/** A continuous progress bar; non-finite values render an empty, unknown track. */
export function ProgressTrack({ pct, label, valueText, size = 'compact', tone = 'primary', tick = null, tickLabel, className = '' }: ProgressTrackProps) {
  const clamp = (v: number) => Math.min(100, Math.max(0, v))
  const value = Number.isFinite(pct) ? clamp(pct) : undefined
  return (
    <span className={`progress-scale ${className}`} title={tick === null ? undefined : valueText}>
      <span className={`progress-track progress-track--${size} progress-track--${tone}`} role="progressbar" aria-label={label}
        aria-valuetext={valueText} aria-valuemin={0} aria-valuemax={100} aria-valuenow={value === undefined ? undefined : roundTo(value, 1)}>
        <i style={{ width: `${value ?? 0}%` }} />
      </span>
      {tick !== null && Number.isFinite(tick) && <>
        <b className="bar-tick" style={{ left: `${clamp(tick)}%` }} />
        {tickLabel && <span className="bar-tick__label" style={{ left: `clamp(4.5em, ${clamp(tick)}%, 100% - 4.5em)` }}>{tickLabel}</span>}
      </>}
    </span>
  )
}
