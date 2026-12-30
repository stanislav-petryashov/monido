import { monthOf, shiftMonth } from './dates'
import type { FinanceSnapshot, HistoryPoint } from './types'

/** The closed months whose net worth is partial: a balance is missing or has no rate (`capitalCoverage[].capitalKnown` false) */
export const partialCapitalMonths = (s: Pick<FinanceSnapshot, 'capitalCoverage'>): Set<string> =>
  new Set(s.capitalCoverage.filter(c => !c.capitalKnown).map(c => c.month))

/** The latest balances' liquid money (the bank accounts) is known: there are balances and none of them is missing or without a rate (`liquidKnown`) */
export const liquidKnown = (s: Pick<FinanceSnapshot, 'capital' | 'capitalCoverage'>): boolean =>
  !!s.capital && s.capitalCoverage.find(c => c.month === monthOf(s.capital!.date))?.liquidKnown === true

/**
 * The month's net worth less the previous month's; null when either month has no point (a gap is not bridged) or a
 * partial one (`partial`).
 */
export function selectedDeltas(history: HistoryPoint[], month: string, partial: ReadonlySet<string>): { month: number | null } {
  const byMonth = new Map(history.filter(p => !partial.has(monthOf(p.date))).map(p => [monthOf(p.date), p.netWorth]))
  const now = byMonth.get(month)
  const then = byMonth.get(shiftMonth(month, -1))
  return { month: now === undefined || then === undefined ? null : now - then }
}
