// The page's worded figures: the period's name and the finding, shared by the page and the title row
import { useTranslation } from 'react-i18next'
import type { Finding } from '../../domain/cashflowPeriod'
import { useDashboard } from '../../lib/dashboardState'
import { fmtMonthRange } from '../../lib/formatters'
import { categoryTitle, signed } from '../../lib/pageHelpers'

/** The period's months as a range ("July–September 2026"); none → '' */
export const periodLabel = (months: string[]): string => (months.length ? fmtMonthRange(months) : '')

/** The finding as a line of text; null — none */
export function useFindingText(finding: Finding | null): string | null {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  return finding && t(finding.key, {
    ...Object.fromEntries(Object.entries(finding.params).map(([k, v]) => [k, k === 'delta' ? signed(v, fmt) : fmt(v)])),
    ...(finding.category && { category: categoryTitle(t, finding.category) }),
  })
}
