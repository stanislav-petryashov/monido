import { useTranslation } from 'react-i18next'
import { fitAxisLabels, textWidth } from '../../components/charts/chartText'
import { useChartFrame } from '../../components/charts/useChartFrame'
import { monthsBetween, shiftMonth } from '../../domain/dates'
import type { GoalPace } from '../../domain/goals'
import { fmtCompact, fmtDate, fmtMonth, fmtMonthYear } from '../../lib/formatters'
import { niceStep } from '../../lib/niceTicks'
import { PRIVACY_MASK, usePrivacy } from '../../lib/privacy'

/** A pace's look: as now, faster and in time, faster yet late, slower (`.gl-pace--*`, the chart's line and the row's sample) */
export type PaceTone = 'now' | 'met' | 'fast' | 'slow'

interface PaceChartProps {
  /** In drawing order: the last lies on top */
  paces: { tone: PaceTone; pace: GoalPace }[]
  target: number
  /** Months to the deadline; 0: it has passed */
  months: number
  /** The plan's month 0, 'YYYY-MM' */
  month: string
  label: string
}

const RIGHT = 16
const BOTTOM = 26
const LANE = 16
/** The narrowest chart that writes its months in full */
const WIDE = 560

/** The months the paces are reached in, over their dots: side by side, one above another where they would touch */
function lanes(ends: { n: number; x: number; text: string }[], width: number) {
  const rows: number[] = []
  return ends.toSorted((a, b) => a.x - b.x).map(end => {
    const w = textWidth(end.text)
    const left = Math.max(0, Math.min(width - w, end.x - w / 2))
    let lane = rows.findIndex(until => left > until + 6)
    if (lane < 0) lane = rows.length
    rows[lane] = left + w
    return { ...end, left, lane }
  })
}

/** What the goal holds month by month at three paces, each up to a dot in the month it reaches the target; a dashed line at the deadline. */
export function PaceChart({ paces, target, months, month, label }: PaceChartProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const { ref, width: W } = useChartFrame(780)
  const wide = W >= WIDE
  const reachedIn = (p: GoalPace) => (p.month === null ? null : p.values.length - 1)
  // a pace many times slower than the rest would press them flat: it leaves the chart at its right edge
  const quick = paces.filter(p => p.tone !== 'slow').flatMap(p => reachedIn(p.pace) ?? [])
  const limit = Math.max(12, months * 2, ...quick.map(n => n * 2))
  const all = paces.flatMap(p => reachedIn(p.pace) ?? limit)
  const N = Math.max(1, months, Math.min(limit, Math.max(...all)))
  const step = niceStep(target, 3)
  // the target is the top of the scale; a round step too close under it would run into its label
  const grid = [...Array.from({ length: Math.ceil(target / step) }, (_, i) => i * step).filter(v => v < target * 0.88), target]
  const axis = (v: number) => (v === 0 ? '0' : hidden ? PRIVACY_MASK : fmtCompact(v))
  const L = Math.ceil(Math.max(...grid.map(v => textWidth(axis(v))))) + 8
  const X = (n: number) => L + (n / N) * (W - L - RIGHT)
  // paces reached in one month share its label
  const ends = paces.flatMap(({ tone, pace }) => {
    const n = reachedIn(pace)
    return n === null || n > N ? [] : [{ tone, n, x: X(n), text: (wide ? fmtMonth : fmtMonthYear)(pace.month!) }]
  })
  const labels = lanes(ends.filter((e, i) => !ends.some((other, k) => k > i && other.n === e.n)), W)
  const top = Math.max(1, ...labels.map(l => l.lane + 1)) * LANE + 10
  const H = top + (wide ? 236 : 180) + BOTTOM
  const Y = (v: number) => H - BOTTOM - (Math.min(v, target) / target) * (H - BOTTOM - top)
  const every = Math.max(1, Math.floor(N / 240))
  const path = (values: number[]) => values.flatMap((v, n) => (n <= N && (n % every === 0 || n === values.length - 1) ? [`${X(n).toFixed(1)} ${Y(v).toFixed(1)}`] : [])).join(' L')
  const ticks = N > 36
    ? Array.from({ length: Math.ceil(N / 12) + 1 }, (_, i) => `${Number(month.slice(0, 4)) + i}-01`)
      .map(ym => ({ n: monthsBetween(month, ym), text: ym.slice(0, 4) })).filter(k => k.n >= 0 && k.n <= N)
    : Array.from({ length: N + 1 }, (_, n) => ({ n, text: fmtDate(shiftMonth(month, n)) }))
  const room = Math.max(1, Math.ceil(ticks.length / Math.max(2, Math.floor((W - L) / 88))))
  const xd = X(months)
  return (
    <svg ref={ref} className="gl-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {grid.map(v => (
        <g key={v}>
          <line className="gl-chart__grid" x1={L} x2={W - RIGHT} y1={Y(v)} y2={Y(v)} />
          <text className="gl-chart__t" x={L - 8} y={Y(v) + 4} textAnchor="end">{axis(v)}</text>
        </g>
      ))}
      {fitAxisLabels(ticks.filter((_, i) => i % room === 0).map(k => ({ ...k, x: X(k.n), anchor: 'middle' as const }))).map(k => (
        <text key={k.n} className="gl-chart__t" x={k.x} y={H - 6} textAnchor="middle">{k.text}</text>
      ))}
      {months > 0 && <>
        <line className="gl-chart__deadline" x1={xd} x2={xd} y1={top} y2={H - BOTTOM} />
        <text className="gl-chart__t" x={xd - 8} y={H - BOTTOM - 10} textAnchor="end">{t('goalsPage.pace.deadline')}</text>
      </>}
      {paces.map(({ tone, pace }) => <path key={tone} className={`gl-chart__pace gl-pace--${tone}`} d={`M${path(pace.values)}`} />)}
      {ends.map(e => <circle key={e.tone} className={`gl-chart__end gl-pace--${e.tone}`} cx={e.x} cy={Y(target)} r={4.5} />)}
      {labels.map(l => <text key={l.n} className="gl-chart__vl" x={l.left} y={top - 12 - l.lane * LANE}>{l.text}</text>)}
    </svg>
  )
}
