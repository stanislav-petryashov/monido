import { monthTotals } from './cashflow'
import { round2 } from './fx'
import type { CategorisedMonth } from './spending'
import type { FinanceSnapshot } from './types'

/**
 * What a closed month (the last one by default) leaves without a category, expenses and income; an amount is null when it
 * is unknown (a line without a rate). Null — all of it is split (or no month)
 */
export function unsplitTotals(s: FinanceSnapshot, month = s.asOf.closedMonth): { month: string; expense: number | null; income: number | null } | null {
  if (!month || !s.trackFlows) return null
  const flow = month === s.asOf.closedMonth ? s.cashflow.closedMonth : monthTotals(s.cashflow.rows, month)
  // a month with no line at all is not in the categorised months: all of it is without a category, but the loan payments
  const loans = s.cashflow.rows.filter(r => r.loan && r.month === month).reduce((sum, r) => sum + (r.expenseBase ?? 0), 0)
  const left = (source: CategorisedMonth[], total: number | null) => {
    const m = source.find(x => x.month === month)
    const v = m ? m.unallocatedBase : total
    return v === null ? null : Math.max(0, round2(v))
  }
  const expense = left(s.spending.months, flow ? flow.expense - loans : null), income = left(s.income.months, flow?.income ?? null)
  // the page shows whole amounts: less than half a unit is nothing left to split
  const open = (v: number | null) => v === null || Math.round(v) > 0
  return open(expense) || open(income) ? { month, expense, income } : null
}
