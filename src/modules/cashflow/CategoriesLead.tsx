import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { unsplitTotals } from '../../domain/unsplitTotals'
import { capitalize, fmtMonth } from '../../lib/formatters'
import { useSnapshot } from '../../lib/useFinanceData'
import { spendingQuery } from './spendingWrites'
import { useBreakdownMonth } from './useBreakdownMonth'

/** The categories screen's subtitle: what the screen is for while its month has no figures, or why what is left to split cannot be counted */
export function CategoriesLead() {
  const { t } = useTranslation()
  const snapshot = useSnapshot().data
  const { shown } = useBreakdownMonth(useQuery({ ...spendingQuery, enabled: snapshot?.trackFlows === true }).data)
  const ym = shown?.month ?? snapshot?.asOf.closedMonth
  if (!snapshot?.trackFlows || !ym || !snapshot.cashflow.rows.some(r => r.month === ym)) return <>{t('cashflowPage.categories.lead')}</>
  const left = unsplitTotals(snapshot, ym)
  // what is left is counted in the card; here only why it cannot be
  if (!left || (left.expense !== null && left.income !== null)) return null
  return <>{t('cashflowPage.categories.unknown', { month: capitalize(fmtMonth(ym)) })}</>
}
