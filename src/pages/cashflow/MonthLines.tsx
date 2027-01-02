import { useId, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { MonthFlow, MonthTotals } from '../../domain/types'
import { COMPACT_LEFT, distinctTickLabels, labelLane, RIGHT, round1 } from '../../components/charts/chartFrame'
import { fitAxisLabels } from '../../components/charts/chartText'
import { useChartFrame } from '../../components/charts/useChartFrame'
import { monthPhrase } from '../../i18n/dates'
import { capitalize, fmtDate, fmtInMonth, fmtMonth, fmtMonthShort } from '../../lib/formatters'
import { niceTicks } from '../../lib/niceTicks'

interface MonthLinesProps {
  /** The window's months (two or more), oldest first, ending at the period's end; a month with null totals (no rate) is a gap */
  months: MonthFlow[]
  onPick: (month: string) => void
  /** The amounts: the dashboard's money, masked in privacy mode */
  fmt: (v: number) => string
  fmtCompact: (v: number, digits?: number) => string
}

const H = 230, TOP = 12, BOTTOM = 26
/** The least room between two month labels, in viewBox units */
const LABEL_ROOM = 72
const known = (m: MonthFlow | undefined): m is MonthTotals => !!m && m.net !== null

/**
 * "By month": income in the primary colour and expenses in grey as two lines on a scale from zero, a dot on the period's
 * last month. The month that overspent most is named at its peak. Each month's column is a button with its three figures as its
 * name; the sums of the month under the pointer or in focus, else of the last one, stand in the key. A month whose totals are unknown breaks the lines; its figures read "—".
 */
export function MonthLines({ months, onPick, fmt, fmtCompact }: MonthLinesProps) {
  const { t } = useTranslation()
  const titleId = useId()
  const { ref, width: W } = useChartFrame(520)
  const [over, setOver] = useState<string | null>(null)
  const [focused, setFocused] = useState<string | null>(null)
  const values = months.filter(known).flatMap(m => [m.income, m.expense])
  const ticks = niceTicks(Math.min(0, ...values), Math.max(0, ...values))
  const labels = distinctTickLabels(ticks, fmtCompact)
  const left = Math.max(COMPACT_LEFT, labelLane(labels)), last = months.length - 1
  const step = (W - left - RIGHT) / last
  const x = (i: number) => round1(left + i * step)
  const y = (v: number) => round1(TOP + (1 - (v - ticks[0]) / (ticks[ticks.length - 1] - ticks[0])) * (H - TOP - BOTTOM))
  const line = (pick: (m: MonthTotals) => number) => months.map((m, i) => (known(m) ? `${known(months[i - 1]) ? 'L' : 'M'}${x(i)} ${y(pick(m))}` : '')).join(' ')
  const end = months[last], read = months.find(m => m.month === (over ?? focused)) ?? end
  const every = Math.max(1, Math.ceil(LABEL_ROOM / step))
  const overspent = months.filter(known).filter(m => Math.round(m.net) < 0)
  const worst = overspent.length > 0 ? overspent.reduce((a, b) => (b.net < a.net ? b : a)) : null
  const money = (v: number | null) => (v === null ? '—' : fmt(v))
  const columnName = (m: MonthFlow) => t('cashflowPage.chart.column', { month: fmtMonth(m.month), income: money(m.income), expense: money(m.expense), net: money(m.net) })
  const onKey = (month: string) => (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(month) } }
  return (
    <section className="card card--p" aria-labelledby={titleId}>
      <h2 className="panel-title" id={titleId}>{t('cashflowPage.chart.title')}</h2>
      <svg ref={ref} className="cf-months" viewBox={`0 0 ${round1(W)} ${H}`} role="group" aria-label={t('cashflowPage.chart.label', { from: fmtMonth(months[0].month), to: fmtMonth(end.month) })}>
        {ticks.map((v, i) => (
          <g key={v}>
            <line className="cf-months__grid" x1={left} x2={round1(W - RIGHT)} y1={y(v)} y2={y(v)} />
            <text className="cf-months__t" x={left - 10} y={y(v)} textAnchor="end" dominantBaseline="middle">{labels[i]}</text>
          </g>
        ))}
        <path className="cf-months__expense" d={line(m => m.expense)} />
        <path className="cf-months__income" d={line(m => m.income)} />
        {known(end) && <>
          <circle className="cf-months__dot cf-months__dot--expense" cx={x(last)} cy={y(end.expense)} r={4.5} />
          <circle className="cf-months__dot" cx={x(last)} cy={y(end.income)} r={4.5} />
        </>}
        {worst && (() => {
          const i = months.findIndex(m => m.month === worst.month), text = `${fmtMonthShort(worst.month)} ${fmt(worst.net)}`, half = text.length * 3.6
          return <text className="cf-months__peak" aria-hidden="true" x={round1(Math.min(Math.max(x(i), left + half), W - RIGHT - half))} y={round1(Math.max(11, y(worst.expense) - 9))} textAnchor="middle">{text}</text>
        })()}
        {fitAxisLabels(months.flatMap((m, i) => ((last - i) % every === 0
          ? [{ month: m.month, x: x(i), anchor: i === last ? 'end' as const : i === 0 ? 'start' as const : 'middle' as const, text: i === last || i < every || m.month.endsWith('-01') ? fmtDate(m.month) : fmtMonthShort(m.month) }]
          : []))).map(l => <text key={l.month} className="cf-months__t" x={l.x} y={H - 6} textAnchor={l.anchor}>{l.text}</text>)}
        {months.map((m, i) => (
          <rect key={`hit-${m.month}`} className="cf-months__hit" role="button" tabIndex={0} aria-label={columnName(m)} aria-pressed={i === last}
            x={round1(x(i) - step / 2)} y={0} width={round1(step)} height={H} onClick={() => onPick(m.month)} onKeyDown={onKey(m.month)}
            onPointerEnter={() => setOver(m.month)} onPointerLeave={() => setOver(null)} onFocus={() => setFocused(m.month)} onBlur={() => setFocused(null)} />
        ))}
      </svg>
      <div className="chart-key" aria-hidden="true">
        <span>{fmtMonth(read.month)}</span>
        <span className="cf-key--income"><i />{t('cashflowPage.chart.income')} {money(read.income)}</span>
        <span className="cf-key--expense"><i />{t('cashflowPage.chart.expenses')} {money(read.expense)}</span>
      </div>
      {worst && <p className="sr-only">{t(overspent.length > 1 ? 'cashflowPage.chart.overspentMost' : 'cashflowPage.chart.overspent', { month: capitalize(worst.month.slice(0, 4) === end.month.slice(0, 4) ? fmtInMonth(worst.month) : monthPhrase(t, 'inMonthYear', worst.month)), amount: fmt(-worst.net) })}</p>}
    </section>
  )
}

