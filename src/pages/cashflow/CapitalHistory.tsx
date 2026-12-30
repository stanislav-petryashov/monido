import { useId, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { ChangePoint, changeHistory } from '../../domain/capitalStory'
import { monthEnd } from '../../domain/dates'
import { round2 } from '../../domain/fx'
import { fitAxisLabels } from '../../components/charts/chartText'
import { useChartFrame } from '../../components/charts/useChartFrame'
import { fmtDate, fmtDayNumeric, fmtMonth, fmtMonthShort, fmtMonthName } from '../../lib/formatters'
import { signed } from '../../lib/pageHelpers'
import { COMPACT_LEFT } from '../../components/charts/chartFrame'

interface CapitalHistoryProps {
  history: ReturnType<typeof changeHistory>
  /** The page's period: its months are banded, its last one is the selected point */
  period: string[]
  /** Sets the page's period to a month: the bridge above shows it */
  onPick: (month: string) => void
  /** The dashboard's money, masked in privacy mode */
  fmt: (v: number) => string
  /** A phone: 342 wide, the month's figures under the charts in place of a tooltip */
  compact?: boolean
  /** Band the period's months: not for a year or all time, whose window is the period */
  band?: boolean
}

/** Each chart's name with its total on the line under it, the heights of the two plots and the room between them */
const NAME = 16, TOTAL = 36, TOP = 48, UPPER = 120, LOWER = 80, BETWEEN = 80
const round1 = (n: number) => Math.round(n * 10) / 10
type Both = ChangePoint & { netWorth: number; added: number }
const both = (p: ChangePoint | undefined): p is Both => !!p && p.netWorth !== null && p.added !== null

/**
 * Who added to net worth since the window's start: two charts one above the other (plain SVG, classes in cashflow.css),
 * what the family saved and paid off itself, and what prices, rates and the unexplained did, the lower on its own scale:
 * on a shared one it would be a flat line. The period is a primary band, its last month the primary points. Each month is
 * a button named by its figures that sets the page's period; focus or hover shows its figures split as in the bridge (on a
 * phone, under the charts).
 */
export function CapitalHistory({ history, period, onPick, fmt, compact = false, band = true }: CapitalHistoryProps) {
  const { t } = useTranslation()
  const uid = useId().replace(/:/g, '')
  const { ref, width } = useChartFrame(compact ? 342 : 1000)
  const points = history.points
  const n = points.length
  const selected = period[period.length - 1]
  const [shown, setShown] = useState<string | null>(null)
  // the family's own part starts where its line does; the rest is what stands between it and net worth
  const known = points.filter(both)
  if (n < 2 || known.length < 2) return <p className="note">{t('capitalChange.history.balancesOnly')}</p>
  const anchor = known[0].added
  const addedSince = (p: ChangePoint) => (p.added === null ? null : round2(p.added - anchor))
  const difference = (p: ChangePoint) => (both(p) ? round2(p.netWorth - p.added) : null)

  const W = width, L = COMPACT_LEFT, R = 12
  const lowerTop = TOP + UPPER + BETWEEN, bottom = lowerTop + LOWER, H = bottom + 40
  const X = (i: number) => L + ((W - L - R) * i) / (n - 1)
  /** One plot: its scale from zero, its line broken at the months without a value */
  const plot = (pick: (p: ChangePoint) => number | null, top: number, height: number) => {
    const values = [0, ...points.map(pick).filter(v => v !== null)]
    const lo = Math.min(...values), hi = Math.max(...values)
    const Y = (v: number) => (hi === lo ? top + height : top + (1 - (v - lo) / (hi - lo)) * height)
    const line = points.map((p, i) => {
      const v = pick(p), before = i > 0 ? pick(points[i - 1]) : null
      return v === null ? '' : `${before === null ? 'M' : 'L'}${round1(X(i))} ${round1(Y(v))}`
    }).join(' ')
    const area = points.slice(1).map((p, i) => {
      const a = pick(points[i]), b = pick(p)
      return a === null || b === null ? '' : `M${round1(X(i))} ${round1(Y(0))}L${round1(X(i))} ${round1(Y(a))}L${round1(X(i + 1))} ${round1(Y(b))}L${round1(X(i + 1))} ${round1(Y(0))}Z`
    }).join('')
    return { Y, line, area }
  }
  const own = plot(addedSince, TOP, UPPER), prices = plot(difference, lowerTop, LOWER)

  const inPeriod = points.map(p => period.includes(p.month))
  const i0 = inPeriod.indexOf(true), i1 = inPeriod.lastIndexOf(true)
  const k = points.findIndex(p => p.month === selected)
  const last = known[known.length - 1]
  const gap = history.largestGap
  const gapAt = gap ? points.findIndex(p => p.month === gap.month) : -1
  const step = (W - L - R) / (n - 1)

  const money = (v: number | null) => (v === null ? '—' : signed(v, fmt))
  const columnName = (p: ChangePoint) => p.netWorth === null
    ? t('capitalChange.history.columnGap', { month: fmtMonth(p.month) })
    : t('capitalChange.history.figures', { month: fmtMonth(p.month), netWorth: money(p.netWorth), added: money(addedSince(p)), rest, difference: money(difference(p)) })
  const onKey = (month: string) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(month) } }
  const start = fmtDayNumeric(monthEnd(points[0].month))
  // a month's lower figure in words: prices and rates, and what the records do not explain when there is any
  const rest = t(points.some(p => Math.round(p.unexplained ?? 0) !== 0) ? 'capitalChange.history.marketsRest' : 'capitalChange.groups.markets')

  const details = (month: string) => {
    const i = points.findIndex(p => p.month === month)
    const p = points[i]
    if (!p || i === 0) return null
    const monthName = fmtMonthName(month)
    return <>
      <div className="ch-tip__head"><b>{fmtMonth(month)}</b><span>{t('capitalChange.history.since', { date: start })}</span></div>
      {p.netWorth === null ? <p>{t('capitalChange.history.columnGap', { month: fmtMonth(month) })}</p> : <dl>
        {p.added !== null && <><dt>{t('capitalChange.history.added')}</dt><dd className="num">{money(addedSince(p))}</dd></>}
        {p.added !== null && <><dt>{t('capitalChange.groups.markets')}</dt><dd className="num">{money(p.markets)}</dd></>}
        {p.added !== null && Math.round(p.unexplained ?? 0) !== 0 && <><dt>{t('capitalChange.rows.unexplained')}</dt><dd className="num">{money(p.unexplained)}</dd></>}
        <dt className="ch-tip__sum">{t('capitalChange.history.grew')}</dt><dd className="num ch-tip__sum">{money(p.netWorth)}</dd>
        <dt>{t('capitalChange.history.alone', { month: monthName })}</dt><dd className="num">{money(p.change)}</dd>
      </dl>}
    </>
  }
  // a month browsed before the window moved gives way to the selected one
  const focusMonth = shown && points.some(p => p.month === shown) ? shown : k > 0 ? selected : points[n - 1].month
  const focusIndex = points.findIndex(p => p.month === focusMonth)
  const tipLeft = focusIndex >= 0 ? Math.min(Math.max(X(focusIndex) / W, 0.12), 0.7) : 0

  return (
    <div className="ch-wrap">
      <p className="cf-meta ch-since">{t('capitalChange.history.since', { date: start })}</p>
      <div className="ch-frame">
        <svg ref={ref} className="ch" viewBox={`0 0 ${round1(W)} ${H}`} role="group"
          aria-label={t('capitalChange.history.label', { from: fmtMonth(points[1].month), to: fmtMonth(points[n - 1].month) })} aria-describedby={`${uid}-table`}>
          {band && i0 >= 0 && <rect className="ch__period" x={round1(X(i0) - step / 2)} y={TOP - 4} width={round1(step * (i1 - i0 + 1))} height={H - TOP + 4} rx={6} />}
          <text className="ch__name" x={L} y={NAME}>{t('capitalChange.history.ownChart')}</text>
          <text className="ch__end" x={L} y={TOTAL}>{money(addedSince(last))}</text>
          <path className="ch__area" d={own.area} />
          <line className="ch__zero" x1={L} x2={W - R} y1={round1(own.Y(0))} y2={round1(own.Y(0))} />
          <path className="ch__line ch__line--own" d={own.line} />
          <text className="ch__name" x={L} y={lowerTop - TOP + NAME + 4}>{t('capitalChange.history.pricesChart')}</text>
          <text className="ch__end" x={L} y={lowerTop - TOP + TOTAL + 4}>{money(difference(last))}</text>
          <line className="ch__zero" x1={L} x2={W - R} y1={round1(prices.Y(0))} y2={round1(prices.Y(0))} />
          <path className="ch__line ch__line--prices" d={prices.line} />
          {gap && gapAt > 0 && <text className="ch__x" x={round1(Math.min(Math.max(X(gapAt), 80), W - 80))} y={round1(prices.Y(gap.amount) + (gap.amount < 0 ? 16 : -8))} textAnchor="middle">
            {t('capitalChange.history.largest', { amount: signed(gap.amount, fmt), month: fmtMonth(gap.month) })}</text>}
          {k > 0 && both(points[k]) && <>
            <circle className="ch__dot" cx={round1(X(k))} cy={round1(own.Y(addedSince(points[k])!))} r={5} />
            <circle className="ch__dot" cx={round1(X(k))} cy={round1(prices.Y(difference(points[k])!))} r={5} />
          </>}
          {fitAxisLabels(points.flatMap((p, i) => (i % (compact ? 3 : 1) === 0 || i === n - 1
            ? [{ month: p.month, x: round1(X(i)), anchor: (i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'), text: i === 0 || p.month.endsWith('-01') ? fmtDate(p.month) : fmtMonthShort(p.month) }]
            : []))).map(l => <text key={l.month} className={l.month === selected ? 'ch__x ch__x--now' : 'ch__x'} x={l.x} y={H - 6} textAnchor={l.anchor}>{l.text}</text>)}
          {points.slice(1).map((p, j) => (
            <rect key={`hit-${p.month}`} className="ch__hit" role="button" tabIndex={0} aria-label={columnName(p)} aria-pressed={p.month === selected}
              x={round1(X(j + 1) - step / 2)} y={0} width={round1(step)} height={H} onClick={() => onPick(p.month)} onKeyDown={onKey(p.month)}
              onMouseEnter={() => setShown(p.month)} onMouseLeave={() => setShown(null)} onFocus={() => setShown(p.month)} onBlur={() => setShown(null)} />
          ))}
        </svg>
        {!compact && shown && <div className="ch-tip" style={{ left: `${tipLeft * 100}%` }} aria-hidden="true">{details(shown)}</div>}
      </div>
      {compact && focusIndex > 0 && <div className="ch-month" aria-live="polite">
        <div className="ch-month__nav">
          <button type="button" className="btn btn--quiet" aria-label={t('capitalChange.history.previous')} disabled={focusIndex <= 1} onClick={() => setShown(points[focusIndex - 1].month)}>‹</button>
          <button type="button" className="btn btn--quiet" aria-label={t('capitalChange.history.next')} disabled={focusIndex >= n - 1} onClick={() => setShown(points[focusIndex + 1].month)}>›</button>
        </div>
        {details(focusMonth)}
        {focusMonth !== selected && <button type="button" className="btn btn--quiet link-accent" onClick={() => onPick(focusMonth)}>{t('capitalChange.history.show', { month: fmtMonth(focusMonth) })}</button>}
      </div>}
      {history.missing.length > 0 && <p className="note">{history.missing.map(m => t('capitalChange.history.columnGap', { month: fmtMonth(m) })).join('; ')}</p>}
      <p className="note">{t('capitalChange.history.note')}</p>
      <table className="sr-only" id={`${uid}-table`}>
        <caption>{t('capitalChange.history.since', { date: start })}</caption>
        <thead><tr><th>{t('capitalChange.history.month')}</th><th>{t('capitalChange.history.netWorth')}</th><th>{t('capitalChange.history.added')}</th><th>{rest}</th></tr></thead>
        <tbody>{points.slice(1).map(p => <tr key={p.month}><td>{fmtMonth(p.month)}</td><td>{money(p.netWorth)}</td><td>{money(addedSince(p))}</td><td>{money(difference(p))}</td></tr>)}</tbody>
      </table>
    </div>
  )
}
