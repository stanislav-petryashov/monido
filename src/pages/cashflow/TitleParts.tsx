// "Split <amount> <month>" on Close month, while the
// last closed month has amounts without a category. Loaded with the analysis chunk (CashflowTitle.tsx).
import { useTranslation } from 'react-i18next'
import { unsplitTotals } from '../../domain/unsplitTotals'
import { Link } from '../../components/ui/Link'
import { useDashboard } from '../../lib/dashboardState'
import { fmtMonthName } from '../../lib/formatters'
import { useCan } from '../../lib/rights'
import { useSnapshot } from '../../lib/useFinanceData'

/** On Close month, once it is closed: "Split <amount> <month>" to the categories screen on that month; none when all is split, for a viewer, with tracking off */
export function SplitAction({ justClosed }: { justClosed?: string }) {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const canEdit = useCan('edit')
  const { data: snapshot, isFetching, isError } = useSnapshot()
  // right after a close the cached snapshot is still from before it
  const stale = justClosed !== undefined && (isFetching || isError || snapshot?.asOf.closedMonth !== justClosed)
  const left = snapshot && canEdit && !stale ? unsplitTotals(snapshot) : null
  // an amount without a rate cannot be named: no button (the categories screen and the page say why)
  if (!left || left.expense === null || left.income === null) return null
  return (
    <Link to={`/cashflow/categories?month=${left.month}`} className={justClosed ? 'btn btn--ghost' : 'btn btn--primary'}>
      {t('cashflowPage.split', { amount: fmt(Math.round(left.expense) > 0 ? left.expense : left.income), month: fmtMonthName(left.month) })}
    </Link>
  )
}
