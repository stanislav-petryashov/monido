import { useTranslation } from 'react-i18next'
import { PeriodLine } from '../../../components/charts/PeriodLine'
import { shiftMonth } from '../../../domain/dates'
import { fmtCompactCurrency, fmtMonth } from '../../../lib/formatters'
import { PRIVACY_MASK, usePrivacy } from '../../../lib/privacy'

/** The 12 months up to the last closed one, or the whole history */
export type AccountWindow = '12' | 'all'

interface BalanceChartProps {
  name: string
  currency: string
  /** The month-end balances up to the last closed month, oldest first */
  balances: { month: string; value: number }[]
  lastMonth: string
  window: AccountWindow
}

/** The account's balance by month in blue; over 12 months the year before is the pale line under it. Nothing until there are two months. */
export function BalanceChart({ name, currency, balances, lastMonth, window }: BalanceChartProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const byMonth = new Map(balances.map(b => [b.month, b.value]))
  const oldest = balances[0]?.month
  const start = window === '12' ? shiftMonth(lastMonth, -11) : oldest
  const points: { month: string; value: number | null }[] = []
  for (let m = oldest && oldest > start ? oldest : start; oldest && m <= lastMonth; m = shiftMonth(m, 1)) points.push({ month: m, value: byMonth.get(m) ?? null })
  if (points.filter(p => p.value !== null).length < 2) return null
  const yearAgo = points.map(p => byMonth.get(shiftMonth(p.month, -12)) ?? null)
  const before = window === '12' && yearAgo.some(v => v !== null) ? yearAgo : undefined
  return (
    <>
      <PeriodLine points={points} from={points[0].month} before={before}
        fmtCompact={(v, digits) => (hidden ? PRIVACY_MASK : fmtCompactCurrency(v, currency, digits))}
        label={t('pages.accounts.balance.label', { name, from: fmtMonth(points[0].month), to: fmtMonth(lastMonth) })} />
      {before && (
        <div className="chart-key acc-key">
          <span><i className="acc-key__now" />{t('pages.accounts.balance.thisYear')}</span>
          <span><i className="acc-key__before" />{t('pages.accounts.balance.lastYear')}</span>
        </div>
      )}
    </>
  )
}
