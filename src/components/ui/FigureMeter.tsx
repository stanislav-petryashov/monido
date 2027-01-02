import { ProgressTrack } from './ProgressTrack'
import '../../styles/side-split.css'

/** One large share, what it is a share of, and the bar, with a mark for what it is compared with */
export function FigureMeter({ value, label, pct, valueText, tick, tickLabel }: { value: string; label: string; pct: number; valueText?: string; tick?: number | null; tickLabel?: string | null }) {
  return <div className="figure-meter">
    <span className="figure-meter__value">{value}</span>
    <span className="figure-meter__label">{label}</span>
    <ProgressTrack pct={pct} label={label} valueText={valueText} tick={tick} tickLabel={tickLabel} size="tall" />
  </div>
}
