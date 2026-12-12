// The page's worded figures: the period's name and the finding, shared by the page and the title row
import { useTranslation } from 'react-i18next'
import type { FindingPart } from '../../domain/cashflowPeriod'
import { useDashboard } from '../../lib/dashboardState'
import { fmtMonthRange, fmtPct } from '../../lib/formatters'
import { signed } from '../../lib/pageHelpers'

/** The period's months as a range ("July–September 2026"); none → '' */
export const periodLabel = (months: string[]): string => (months.length ? fmtMonthRange(months) : '')

/** The params the domain gives as numbers, worded: amounts in money (masked in privacy mode), rates in percent */
const MONEY = ['net', 'amount']
const RATES = ['rate', 'usualRate']

/** A finding's sentences as one line of text */
export function useFindingText(parts: FindingPart[], months: string[]): string {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const label = periodLabel(months)
  const period = label.charAt(0).toLocaleUpperCase() + label.slice(1)
  return parts.map(p => t(p.key, Object.fromEntries([...Object.entries(p.params).map(([k, v]) => [k,
    typeof v !== 'number' ? v : MONEY.includes(k) ? fmt(v) : RATES.includes(k) ? fmtPct(v) : k === 'delta' ? signed(v, fmt) : v]), ['period', period]]))).join(' ')
}

