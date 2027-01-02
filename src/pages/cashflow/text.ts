import { fmtMonthRange } from '../../lib/formatters'

/** The period's months as a range ("July–September 2026"); none → '' */
export const periodLabel = (months: string[]): string => (months.length ? fmtMonthRange(months) : '')
