// Where a period's money came from and where it went (docs/finance-rules.md): the income by category on one side; what was
// saved, the loan payments and the other spending on the other, for the family or one member. Both sides add up to the
// same total: the income, or the expenses when they are more, and then the difference is taken from savings.
// Moves inside net worth (early repayments, purchases, sales, new loans) are not in it.
import type { PeriodFlows } from './cashflowPeriod'
import { round2 } from './fx'
import type { CategorisedMonth } from './spending'
import type { FlowExtra } from './types'

export interface FlowSource {
  key: 'savings' | 'category' | 'notSplit'
  /** The category's; empty for the other two */
  name: string
  /** A one-off category's: not expected to repeat, so no plan counts on it */
  oneOff?: boolean
  amount: number
}

export interface FlowUse {
  key: 'saved' | 'loans' | 'mandatory' | 'optional' | 'notSplit'
  amount: number
  /** Percent of the income; null when more was spent than came in */
  share: number | null
}

export type IncomeFlow =
  | {
    /** Income minus expenses, the loan payments whole; below zero — overspent */
    net: number
    /** What the diagram's middle stands for: the income, or the expenses when they are more */
    total: number
    /** From savings first, then the categories, largest first, then what no category holds; none under half a unit, as the page writes whole ones */
    sources: FlowSource[]
    uses: FlowUse[]
    /** The two parts of the loan payments, of those whose split is known */
    paidDown: number
    interest: number
    /** Net deposits into investment accounts; below zero — withdrawn */
    invested: number
    newLoans: string[]
  }
  | { problem: 'noRate' }
  | { problem: 'linesExceed'; month: string }
  /** The period's income is below zero: there is nothing to divide */
  | { problem: 'negativeIncome' }

const sum = (xs: number[]) => round2(xs.reduce((a, b) => a + b, 0))
const shown = (x: { amount: number }) => Math.round(x.amount) > 0
/** A month's categories may pass its income by the rounding of each converted line, no more */
const exceeds = (m: CategorisedMonth) => m.totalBase !== null && m.allocatedBase - m.totalBase > 0.01 + 0.005 * m.categories.length

/** `flows`, `income` (the categorised months) and `extras` are of the same person (`member`; null — the family) */
export function incomeFlow(flows: PeriodFlows | null, income: CategorisedMonth[], months: string[], extras: FlowExtra[], member: string | null = null): IncomeFlow {
  if (!flows) return { problem: 'noRate' }
  // a month a member has nothing in has no entry
  const known: Exclude<FlowExtra, { noRate: true }>[] = []
  for (const e of extras) {
    if (e.member !== member || !months.includes(e.month)) continue
    if ('noRate' in e) return { problem: 'noRate' }
    known.push(e)
  }
  const earned = income.filter(m => months.includes(m.month))
  const over = known.find(e => e.linesExceed) ?? earned.find(exceeds)
  if (over) return { problem: 'linesExceed', month: over.month }
  if (flows.income < 0) return { problem: 'negativeIncome' }

  const byCategory = new Map<number, { name: string; oneOff: boolean; amount: number }>()
  for (const c of earned.flatMap(m => m.categories)) {
    if (c.amountBase === null) return { problem: 'noRate' }
    byCategory.set(c.categoryId, { name: c.name, oneOff: c.oneOff, amount: (byCategory.get(c.categoryId)?.amount ?? 0) + c.amountBase })
  }
  const categories = [...byCategory.values()].map(c => ({ key: 'category' as const, name: c.name, ...(c.oneOff && { oneOff: true }), amount: round2(c.amount) })).sort((a, b) => b.amount - a.amount)

  const of = (k: 'payments' | 'principal' | 'invested' | 'mandatory' | 'optional') => sum(known.map(e => e[k]))
  const mandatory = of('mandatory'), optional = of('optional'), principal = of('principal')
  const partial = flows.income <= 0 || Math.round(flows.net) < 0
  // the saved share is the page's savings rate, rounded where it is computed
  const share = (key: FlowUse['key'], amount: number) => (partial ? null : key === 'saved' ? flows.rate : (amount / flows.income) * 100)
  const uses: [FlowUse['key'], number][] = [
    ['saved', flows.net], ['loans', flows.loans], ['mandatory', mandatory], ['optional', optional],
    ['notSplit', round2(flows.expense - flows.loans - mandatory - optional)],
  ]
  return {
    net: flows.net, total: Math.max(flows.income, flows.expense),
    sources: [
      { key: 'savings' as const, name: '', amount: -flows.net }, ...categories,
      { key: 'notSplit' as const, name: '', amount: round2(flows.income - sum(categories.map(c => c.amount))) },
    ].filter(shown),
    uses: uses.map(([key, amount]) => ({ key, amount, share: share(key, amount) })).filter(shown),
    paidDown: principal, interest: round2(of('payments') - principal), invested: of('invested'),
    newLoans: [...new Set(known.flatMap(e => e.newLoans))],
  }
}
