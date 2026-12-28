import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { unsplitTotals } from '../../domain/cashflowPeriod'
import { useDashboard } from '../../lib/dashboardState'
import { fmtMonth } from '../../lib/formatters'
import { useSnapshot } from '../../lib/useFinanceData'
import { spendingQuery } from './spendingWrites'
import { useBreakdownMonth } from './useBreakdownMonth'

/** The categories screen's subtitle: what the month it shows still leaves without a category; what the screen is for while that month has no figures */
export function CategoriesLead() {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const snapshot = useSnapshot().data
  const { shown } = useBreakdownMonth(useQuery({ ...spendingQuery, enabled: snapshot?.trackFlows === true }).data)
  const ym = shown?.month ?? snapshot?.asOf.closedMonth
  if (!snapshot?.trackFlows || !ym || !snapshot.cashflow.rows.some(r => r.month === ym)) return <>{t('cashflowPage.categories.lead')}</>
  const left = unsplitTotals(snapshot, ym)
  const name = fmtMonth(ym)
  const month = name.charAt(0).toLocaleUpperCase() + name.slice(1)
  if (!left) return <>{t('cashflowPage.categories.done', { month })}</>
  if (left.expense === null || left.income === null) return <>{t('cashflowPage.categories.unknown', { month })}</>
  const key = Math.round(left.income) === 0 ? 'leftExpense' : Math.round(left.expense) === 0 ? 'leftIncome' : 'left'
  return <>{t(`cashflowPage.categories.${key}`, { month, expense: fmt(left.expense), income: fmt(left.income) })}</>
}
