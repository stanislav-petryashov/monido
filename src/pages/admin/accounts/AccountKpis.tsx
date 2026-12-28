import { RecordKpis } from '../../../components/cards/RecordKpis'
import { useTranslation } from 'react-i18next'
import type { AccountReturn } from '../../../domain/accountReturn'
import type { AccountStats } from '../../../domain/accountStats'
import { shiftMonth } from '../../../domain/dates'
import { fmtDayYear, fmtMonth, fmtPct, fmtMonthName, fmtMonthOf } from '../../../lib/formatters'
import { signed } from '../../../lib/pageHelpers'
import { useMoney } from '../../../lib/privacy'

interface AccountKpisProps {
  stats: AccountStats
  /** The month the figures are of: the last closed one */
  month: string
  /** The month's income and expense; null — no flow row, or the account keeps only its balance */
  flow: { income: number; expense: number } | null
  /** The account's currency */
  currency: string
  /**
   * The snapshot's side: the account's value in its currency (null — the account is not in it, or has no rate), the
   * snapshot's currency and the date of its rates
   */
  base: { valueBase: number | null; currency: string; date: string } | null
  /** An investment account's return (accountReturn); null — not known yet; absent — not an investment account */
  ret?: AccountReturn | null
}

/**
 * The KPI strip under the account's head: the balance at the month end (a foreign account also in the snapshot's
 * currency at its rate), the change over the month and over the year with % against the month compared, each only when
 * there is such a month — until the year is there, what came in and went out in the month — and an investment account's return. Every amount is masked in privacy mode.
 */
export function AccountKpis({ stats, month, flow, currency, base, ret }: AccountKpisProps) {
  const { t } = useTranslation()
  const masked = useMoney()
  const money = (v: number, cur = currency) => masked(v, cur)
  const since = (pct: number | null, ago: number) => {
    if (pct === null) return null
    const then = shiftMonth(month, -ago)
    return t('pages.accounts.kpi.since', { pct: fmtPct(pct, { sign: true }), month: fmtMonthOf(then), year: then.slice(0, 4) })
  }
  const change = (v: number | null) => (v === null ? '—' : signed(v, money))
  const foreign = base !== null && base.valueBase !== null && base.currency !== currency
  const cells: { key: string; label: string; value: string; meta: string | null }[] = [
    {
      key: 'balance', label: t('pages.accounts.kpi.balance', { month: fmtMonth(month) }),
      value: stats.last === null ? '—' : money(stats.last),
      meta: foreign ? t('pages.accounts.kpi.atRate', { amount: money(base.valueBase!, base.currency), date: fmtDayYear(base.date) }) : null,
    },
  ]
  if (stats.monthChange !== null) cells.push({ key: 'month', label: t('pages.accounts.kpi.month'), value: change(stats.monthChange), meta: since(stats.monthPct, 1) })
  if (stats.yearChange !== null) cells.push({ key: 'year', label: t('pages.accounts.kpi.year'), value: change(stats.yearChange), meta: since(stats.yearPct, 12) })
  else if (flow) cells.push(
    { key: 'income', label: t('pages.accounts.kpi.income', { month: fmtMonthName(month) }), value: money(flow.income), meta: null },
    { key: 'expense', label: t('pages.accounts.kpi.expense', { month: fmtMonthName(month) }), value: money(flow.expense), meta: null },
  )
  if (ret !== undefined) {
    cells.push({
      key: 'return', label: t('pages.accounts.kpi.return'),
      value: ret?.annualRate != null ? fmtPct(ret.annualRate * 100, { sign: true }) : '—',
      meta: ret === null ? t('pages.accounts.kpi.returnUnknown')
        : t(ret.annualRate === null ? 'pages.accounts.kpi.returnShort' : 'pages.accounts.kpi.returnSince', { gain: change(ret.gain), month: fmtMonthOf(ret.firstMonth), year: ret.firstMonth.slice(0, 4), count: ret.months }),
    })
  }
  return (
    <RecordKpis label={t('pages.accounts.kpi.figures')} cells={cells} className={cells.length === 3 ? 'kpis--three' : ''} />
  )
}
