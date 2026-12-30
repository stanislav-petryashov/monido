import { useTranslation } from 'react-i18next'
import { FactList } from '../../../components/cards/FactList'
import type { AccountReturn } from '../../../domain/accountReturn'
import type { AccountStats } from '../../../domain/accountStats'
import { monthEnd } from '../../../domain/dates'
import { fmtDay, fmtDayYear, fmtMonthOf, fmtPct } from '../../../lib/formatters'
import { ownerName } from '../../../lib/ownerName'
import { signed } from '../../../lib/pageHelpers'
import { useMoney } from '../../../lib/privacy'

interface AccountSummaryProps {
  stats: AccountStats
  /** The month the figures are of: the last closed one */
  month: string
  /** The owner; '' — none */
  member: string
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

/** The account's balance at the month end (a foreign one also in the snapshot's currency), beside its change over the month and the year (each only when there is a month to compare with) and an investment account's return. */
export function AccountSummary({ stats, month, member, currency, base, ret }: AccountSummaryProps) {
  const { t } = useTranslation()
  const masked = useMoney()
  const change = (v: number) => signed(v, n => masked(n, currency))
  const date = fmtDay(monthEnd(month))
  const balance = stats.last === null ? '—' : masked(stats.last, currency)
  const label = member ? t('pages.accounts.kpi.balanceOf', { name: ownerName(member), date }) : t('pages.accounts.kpi.balance', { date })
  const rows = [
    ...(stats.monthChange === null ? [] : [{ key: 'month', label: t('pages.accounts.kpi.month'), value: change(stats.monthChange) }]),
    ...(stats.yearChange === null ? [] : [{ key: 'year', label: t('pages.accounts.kpi.year'), value: change(stats.yearChange), note: stats.yearPct === null ? null : fmtPct(stats.yearPct, { sign: true }) }]),
    ...(ret === undefined ? [] : [{
      key: 'return', label: t('pages.accounts.kpi.return'),
      value: ret?.annualRate != null ? fmtPct(ret.annualRate * 100, { sign: true }) : '—',
      note: ret === null ? t('pages.accounts.kpi.returnUnknown')
        : t(ret.annualRate === null ? 'pages.accounts.kpi.returnShort' : 'pages.accounts.kpi.returnSince', { gain: change(ret.gain), month: fmtMonthOf(ret.firstMonth), year: ret.firstMonth.slice(0, 4), count: ret.months }),
    }]),
  ]
  return (
    <div className="record-top">
      <div>
        <span className="figure-label">{label}</span>
        <div className="hl__value" role="region" tabIndex={0} aria-label={balance}>{balance}</div>
        {base !== null && base.valueBase !== null && base.currency !== currency && (
          <p className="note">{t('pages.accounts.kpi.atRate', { amount: masked(base.valueBase, base.currency), date: fmtDayYear(base.date) })}</p>
        )}
      </div>
      {rows.length > 0 && <FactList label={t('pages.accounts.kpi.figures')} rows={rows} />}
    </div>
  )
}
