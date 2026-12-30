import { fmtDate, fmtMonthShort } from '../../lib/formatters'
import { niceTicks } from '../../lib/niceTicks'
import '../../styles/wchart.css'
import { COMPACT_LEFT, distinctTickLabels, labelLane, RIGHT, round1 } from './chartFrame'
import { useChartFrame } from './useChartFrame'

const H = 210
const TOP = 12
const BOTTOM = 26
/** The least room between two month labels, in viewBox units */
const LABEL_ROOM = 76

interface PeriodLineProps {
  /** Consecutive calendar months; null — no value that month, the line breaks there */
  points: { month: string; value: number | null }[]
  /** The month the chosen period starts at: from it on the line is blue; null — the whole line is quiet */
  from: string | null
  /** The same months a year earlier, point for point: a pale line on the same scale */
  before?: (number | null)[]
  fmtCompact: (v: number, digits?: number) => string
  label: string
}


/** A value by month as one line on a labelled scale: quiet, the chosen period in the primary colour up to a dot on the last value; the year before, when given, pale beside it. */
export function PeriodLine({ points, from, before, fmtCompact, label }: PeriodLineProps) {
  const { ref, width: W } = useChartFrame(680)
  const knownOf = (values: (number | null)[]) => points.flatMap((p, i) => {
    const value = values[i]
    return value === null ? [] : [{ i, month: p.month, value }]
  })
  const known = knownOf(points.map(p => p.value))
  if (!known.length) return null
  const past = before ? knownOf(before) : []
  const values = [...known, ...past].map(p => p.value)
  const ticks = niceTicks(Math.min(...values), Math.max(...values))
  const labels = distinctTickLabels(ticks, fmtCompact)
  const left = Math.max(COMPACT_LEFT, labelLane(labels))
  const last = points.length - 1
  const x = (i: number) => left + (last ? i / last : 0.5) * (W - left - RIGHT)
  const y = (v: number) => TOP + (1 - (v - ticks[0]) / (ticks[ticks.length - 1] - ticks[0])) * (H - TOP - BOTTOM)
  // one polyline per run of consecutive known months
  const runs = (list: typeof known) => list.reduce<(typeof known)[]>((all, p) => {
    const run = all.at(-1)
    if (run && run[run.length - 1].i === p.i - 1) run.push(p)
    else all.push([p])
    return all
  }, [])
  const line = (run: typeof known) => run.map(p => `${round1(x(p.i))},${round1(y(p.value))}`).join(' ')
  /** A run as a line, a month alone between empty ones as a point */
  const mark = (run: typeof known) => run.length > 1
    ? <polyline key={run[0].i} points={line(run)} />
    : <circle key={run[0].i} cx={round1(x(run[0].i))} cy={round1(y(run[0].value))} r={1.5} />
  const end = known[known.length - 1]
  const pastEnd = past.at(-1)
  const every = Math.max(1, Math.ceil(last / Math.max(1, Math.floor((W - left - RIGHT) / LABEL_ROOM))))
  return (
    <svg ref={ref} className="wchart period-line" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {ticks.map((tick, k) => (
        <g key={tick}>
          <line className="wchart__tick" x1={left} x2={W - RIGHT} y1={round1(y(tick))} y2={round1(y(tick))} />
          <text className="period-line__t" x={left - 10} y={round1(y(tick))} textAnchor="end" dominantBaseline="middle">{labels[k]}</text>
        </g>
      ))}
      {past.length > 0 && <g className="wchart__before">{runs(past).map(mark)}</g>}
      {pastEnd && <circle className="wchart__dot wchart__dot--before" cx={round1(x(pastEnd.i))} cy={round1(y(pastEnd.value))} r={4} />}
      <g className="wchart__past">{runs(known).map(mark)}</g>
      {from !== null && <g className="wchart__now">{runs(known.filter(p => p.month >= from)).map(mark)}</g>}
      <circle className={from !== null && end.month < from ? 'wchart__dot wchart__dot--before' : 'wchart__dot'} cx={round1(x(end.i))} cy={round1(y(end.value))} r={5} />
      {points.map((p, i) => ((last - i) % every === 0 ? (
        <text key={p.month} className="period-line__t" x={round1(x(i))} y={H - 6} textAnchor={i === last && last > 0 ? 'end' : i === 0 && last > 0 ? 'start' : 'middle'}>{(before ? fmtMonthShort : fmtDate)(p.month)}</text>
      ) : null))}
    </svg>
  )
}
