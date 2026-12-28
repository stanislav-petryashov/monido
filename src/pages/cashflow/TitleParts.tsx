// The Income and expenses title row (RouteDef.subtitle and .primary): the finding of the page's period and "Split <amount>
// <month>" while the last closed month has amounts without a category. Loaded with the analysis chunk (CashflowTitle.tsx).
import { useTranslation } from 'react-i18next'
import { cashflowPeriodView, unsplitTotals } from '../../domain/cashflowPeriod'
import { Freshness } from '../../components/layout/Freshness'
import { Link } from '../../components/ui/Link'
import { useDashboard } from '../../lib/dashboardState'
import { fmtMonth, fmtMonthName } from '../../lib/formatters'
import { useCan } from '../../lib/rights'
import { useSnapshot } from '../../lib/useFinanceData'
import { usePageState } from './period'
import { useFindingText } from './text'

/** The subtitle: the expenses of the page's period against the usual; the data month and rate while there is nothing to compare with */
export function CashflowFinding() {
  const [state] = usePageState()
  const snapshot = useSnapshot().data
  const view = snapshot?.trackFlows ? cashflowPeriodView(snapshot, state.kind, state.month) : null
  const text = useFindingText(view?.finding ?? null)
  return text ? <>{text}</> : <Freshness />
}

/** The primary: "Split <amount> <month>" to the categories screen on that month; none when all is split, for a viewer, with tracking off */
export function SplitAction() {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const canEdit = useCan('edit')
  const snapshot = useSnapshot().data
  const left = snapshot && canEdit ? unsplitTotals(snapshot) : null
  // an amount without a rate cannot be named: no button (the categories screen and the page say why)
  if (!left || left.expense === null || left.income === null) return null
  return (
    <Link to={`/cashflow/categories?month=${left.month}`} className="btn btn--primary">
      {t('cashflowPage.split', { amount: fmt(Math.round(left.expense) > 0 ? left.expense : left.income), month: fmtMonthName(left.month) })}
    </Link>
  )
}

/** The categories screen's subtitle: what the last closed month still leaves without a category; what the screen is for while there is no month to name */
export function CategoriesLead() {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const snapshot = useSnapshot().data
  const closed = snapshot?.trackFlows ? snapshot.asOf.closedMonth : null
  if (!snapshot || !closed || !snapshot.cashflow.closedMonth) return <>{t('cashflowPage.categories.lead')}</>
  const left = unsplitTotals(snapshot)
  const name = fmtMonth(closed)
  const month = name.charAt(0).toLocaleUpperCase() + name.slice(1)
  if (!left) return <>{t('cashflowPage.categories.done', { month })}</>
  if (left.expense === null || left.income === null) return <>{t('cashflowPage.categories.unknown', { month })}</>
  const key = Math.round(left.income) === 0 ? 'leftExpense' : Math.round(left.expense) === 0 ? 'leftIncome' : 'left'
  return <>{t(`cashflowPage.categories.${key}`, { month, expense: fmt(left.expense), income: fmt(left.income) })}</>
}
