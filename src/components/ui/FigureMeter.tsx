import { ProgressTrack } from './ProgressTrack'
import '../../styles/side-split.css'

/** One large share, what it is a share of, and the bar */
export function FigureMeter({ value, label, pct, valueText }: { value: string; label: string; pct: number; valueText?: string }) {
  return <div className="figure-meter">
    <span className="figure-meter__value">{value}</span>
    <span className="figure-meter__label">{label}</span>
    <ProgressTrack pct={pct} label={label} valueText={valueText} size="tall" />
  </div>
}
