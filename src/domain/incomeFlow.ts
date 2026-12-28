// Where a period's income went (docs/finance-rules.md): what was spent (the spending groups, loan interest, what is not split
// by category), what was saved (income minus expenses, as everywhere) and what paid down debt, for the family or one member.
// Moves inside net worth (early repayments, purchases, sales, new loans) are not in it.
// income = spent + saved + paid down, in the whole units the screen shows; saved below zero is overspending.
import type { PeriodFlows } from './cashflowPeriod'
import { round2 } from './fx'
import type { FlowExtra } from './types'

export type SpentKey = 'mandatory' | 'interest' | 'optional' | 'notSplit'
export interface FlowPart {
  key: 'saved' | 'paidDown' | 'spent'
  amount: number
  /** Percent of the income; null without income */
  share: number | null
  /** Percent of the bar: the income, or all that was spent and repaid when that is more */
  width: number
}

export type IncomeFlow =
  | {
    income: number
    /** Income minus expenses, the loan payments whole: the page's "Saved"; below zero — overspent */
    net: number
    /** The bar's parts above zero, in the order they are drawn; `spent` ends it */
    parts: FlowPart[]
    paidDown: number
    spent: number
    /** What `spent` went on, the parts above zero */
    spentOn: { key: SpentKey; amount: number }[]
    /** Where `net` went when the family moved money to or from investments; the key says the direction, no amount is below zero */
    moved: { key: 'stayed' | 'fromAccounts' | 'invested' | 'fromInvestments'; amount: number }[]
    newLoans: string[]
  }
  | { problem: 'noRate' }
  | { problem: 'linesExceed'; month: string }
  /** The period's income is below zero: there is nothing to divide */
  | { problem: 'negativeIncome' }

const SPENT: readonly SpentKey[] = ['mandatory', 'interest', 'optional', 'notSplit']

const sum = (xs: number[]) => round2(xs.reduce((a, b) => a + b, 0))
/** To the unit as formatAmount writes it: halves away from zero on both sides */
const whole = (v: number) => Math.sign(v) * Math.round(Math.abs(v))

/** `flows` and `extras` are of the same person (`member`; null — the family) and period */
export function incomeFlow(flows: PeriodFlows | null, months: string[], extras: FlowExtra[], member: string | null = null): IncomeFlow {
  if (!flows) return { problem: 'noRate' }
  // a month a member has nothing in has no entry
  const known: Exclude<FlowExtra, { noRate: true }>[] = []
  for (const e of extras) {
    if (e.member !== member || !months.includes(e.month)) continue
    if ('noRate' in e) return { problem: 'noRate' }
    known.push(e)
  }
  const over = known.find(e => e.linesExceed)
  if (over) return { problem: 'linesExceed', month: over.month }
  if (flows.income < 0) return { problem: 'negativeIncome' }

  const of = (k: 'payments' | 'principal' | 'invested' | 'mandatory' | 'optional') => sum(known.map(e => e[k]))
  const payments = of('payments'), principal = of('principal'), mandatory = of('mandatory'), optional = of('optional')
  // income, saved and the debt paid are written elsewhere on the site: spending takes the unit their rounding leaves
  const income = whole(flows.income), net = whole(flows.net), outgo = income - net
  const paidDown = Math.min(whole(principal), Math.max(0, outgo))
  const spent = Math.max(0, outgo - paidDown)

  const on: Record<SpentKey, number> = {
    mandatory: whole(mandatory), interest: whole(payments - principal), optional: whole(optional),
    notSplit: Math.max(0, whole(round2(flows.expense - payments - mandatory - optional))),
  }
  // the interest takes the rounding of the list (the page writes the others in its other cards too), else the largest part
  const left = spent - sum(Object.values(on))
  const taker = on.interest + left > 0 && on.interest > 0 ? 'interest' : SPENT.reduce<SpentKey>((a, b) => (on[b] > on[a] ? b : a), 'notSplit')
  on[taker] += left

  const invested = whole(of('invested')), stayed = net - invested
  const moved = invested === 0 ? [] : [
    { key: stayed < 0 ? 'fromAccounts' as const : 'stayed' as const, amount: Math.abs(stayed) },
    { key: invested < 0 ? 'fromInvestments' as const : 'invested' as const, amount: Math.abs(invested) },
  ].filter(m => m.amount > 0)

  const bar = Math.max(income, spent + paidDown)
  return {
    income, net, paidDown, spent, moved,
    parts: ([['saved', net], ['paidDown', paidDown], ['spent', spent]] as const).filter(([, amount]) => amount > 0)
      .map(([key, amount]) => ({ key, amount, share: income > 0 ? (amount / income) * 100 : null, width: (amount / bar) * 100 })),
    spentOn: SPENT.filter(key => on[key] > 0).map(key => ({ key, amount: on[key] })),
    newLoans: [...new Set(known.flatMap(e => e.newLoans))],
  }
}
