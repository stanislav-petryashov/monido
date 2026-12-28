import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import type { AccountStats } from '../../../domain/accountStats'
import { Disclosure, DisclosureGroup } from '../../../components/ui/Disclosure'
import { fmtCurrency, fmtMonth, fmtMonthShort, fmtMonthYear, fmtNum } from '../../../lib/formatters'
import { signed } from '../../../lib/pageHelpers'
import { useMoney, usePrivacy } from '../../../lib/privacy'
import { useChartFrame } from '../../../components/charts/useChartFrame'

/** The tint steps of a cell: its change against the history's largest, in thirds */
const LEVELS = 3
const MONTHS = Array.from({ length: 12 }, (_, i) => `2000-${String(i + 1).padStart(2, '0')}`)

interface MonthHeatmapProps {
  stats: Pick<AccountStats, 'heat' | 'changes'>
  /** The last closed month: its cell is outlined */
  lastMonth: string
  currency: string
  /** A phone: the cells carry no numbers */
  compact: boolean
}

/** The unit of every cell, by the largest change: a table in one unit needs no «k» in its cells */
const UNITS = [['million', 1e6, 1e7], ['thousand', 1e3, 1e4], ['one', 1, 0]] as const

/**
 * «Month by month», folded: its row says how many months went up and down. Nothing until one month has a change.
 */
export function MonthHeatmap(props: MonthHeatmapProps) {
  const { t } = useTranslation()
  const known = props.stats.changes.map(c => c.change).filter((c): c is number => c !== null)
  // no month with a change yet: a grid of empty cells says nothing
  if (known.length === 0) return null
  return (
    <DisclosureGroup>
      <Disclosure title={t('pages.accounts.heat.title')} hint={t('pages.accounts.heat.meta', { count: known.filter(c => c > 0).length, down: known.filter(c => c < 0).length })}>
        <Heatmap {...props} known={known} />
      </Disclosure>
    </DisclosureGroup>
  )
}

/**
 * One row per calendar year of the account's history, a cell per month tinted by the month's change — up, down, three
 * steps by its size against the largest —, the value in whole units of one size for the whole table (named under it), none
 * on a phone, the last closed month outlined, a gap in the history dashed (the first month plain, months outside the
 * history empty); a visually hidden line names the biggest rise and fall; a key. Its own component: it is measured when
 * the row opens.
 */
function Heatmap({ stats, lastMonth, currency, compact, known }: MonthHeatmapProps & { known: number[] }) {
  const { ref: heatRef, width, scale } = useChartFrame<HTMLDivElement>(700)
  const halfYears = scale > 1 && width < 700
  const groups = halfYears ? [0, 6] : [0]
  const columns = halfYears ? 6 : 12
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const masked = useMoney()
  const largest = Math.max(0, ...known.map(Math.abs))
  const [unit, size] = UNITS.find(([, , from]) => largest >= from)!
  const numbers = !compact && !hidden
  const short = (c: number) => signed(Math.round(c / size), v => fmtNum(v, 0))
  const tone = (c: number) => (c === 0 || largest === 0 ? '' : ` acc-heat__cell--${c > 0 ? 'up' : 'down'}-${Math.max(1, Math.ceil((Math.abs(c) / largest) * LEVELS))}`)
  const years = stats.heat.map(r => r.year)
  const first = stats.changes[0].month
  /** A cell without a change: before the history or after the last closed month empty, the first month plain, a real gap dashed */
  const blank = (ym: string) => (ym < first || ym > lastMonth ? ' acc-heat__cell--out' : ym === first ? '' : ' acc-heat__cell--none')
  const money = (c: number) => signed(c, v => masked(v, currency))
  /** The month with the largest change of that sign, for the screen reader */
  const extreme = (sign: 1 | -1) => stats.changes.reduce<{ month: string; change: number } | null>((best, c) =>
    (c.change !== null && c.change * sign > 0 && (!best || c.change * sign > best.change * sign) ? { month: c.month, change: c.change } : best), null)
  const summary = ([[extreme(1), 'pages.accounts.heat.biggestUp'], [extreme(-1), 'pages.accounts.heat.biggestDown']] as const)
    .flatMap(([m, key]) => (m ? [t(key, { month: fmtMonth(m.month), change: money(m.change) })] : [])).join(' ')

  return (
    <>
      <div ref={heatRef} className="acc-heatmap" role="img" aria-label={t('pages.accounts.heat.label', { from: years[0], to: years[years.length - 1] })}>
      {groups.map(offset => <div key={offset}>
        {halfYears && <p className="acc-heat__half">{fmtMonthShort(MONTHS[offset])} — {fmtMonthShort(MONTHS[offset + 5])}</p>}
        <div className={halfYears ? 'acc-heat acc-heat--half' : 'acc-heat'}>
        <span />
        {MONTHS.slice(offset, offset + columns).map((m, i) => <span key={m} className="acc-heat__month" title={fmtMonth(m)}>{compact ? fmtNum(offset + i + 1, 0) : fmtMonthShort(m)}</span>)}
        {stats.heat.map(row => (
          <Fragment key={row.year}>
            <span className="acc-heat__year">{row.year}</span>
            {row.cells.slice(offset, offset + columns).map((cell, k) => { const i = offset + k; return cell === null
              ? <span key={i} className={`acc-heat__cell${blank(`${row.year}-${String(i + 1).padStart(2, '0')}`)}`} />
              : (
                <span key={i} className={`acc-heat__cell num${tone(cell.change)}${cell.month === lastMonth ? ' acc-heat__cell--last' : ''}`}
                  title={`${fmtMonthYear(cell.month)}: ${money(cell.change)}`}>
                  {numbers ? short(cell.change) : ''}
                </span>
              )})}
          </Fragment>
        ))}
        </div>
      </div>)}
      </div>
      {/* the grid is a picture to a screen reader: its extremes, in words */}
      <p className="sr-only">{summary}</p>
      <div className="acc-heat__key">
        {/* the currency's own sign, as the amounts elsewhere carry it */}
        {numbers && <span className="acc-heat__unit">{t(`pages.accounts.heat.unit.${unit}`, { currency: fmtCurrency(0, currency).replace(/[\d\s]/g, '') })}</span>}
        <span>{t('pages.accounts.heat.less')}</span>
        <i className="acc-heat__cell--down-3" /><i className="acc-heat__cell--down-1" /><i className="acc-heat__cell--up-1" /><i className="acc-heat__cell--up-3" />
        <span>{t('pages.accounts.heat.more')}</span>
        <span className="acc-heat__note">{t('pages.accounts.heat.note')}</span>
      </div>
    </>
  )
}
