// Where a period's income went (docs/finance-rules.md): what was kept (stayed on accounts, paid down debt, invested) and
// what was spent (the spending groups, loan interest, what is not split by category), for the family or one member. When a
// kept part would be negative, that money came from the family's accounts or investments: it is `taken`, and the picture is
// that much larger than the income. Moves inside net worth (early repayments, purchases, sales, new loans) are not in it.
// kept + spent = income + taken, to the cent.
import type { PeriodFlows } from './cashflowPeriod'
import { round2 } from './fx'
import type { FlowExtra } from './types'

export interface FlowPart<K extends string = string> {
  key: K
  amount: number
  /** Percent of `total` */
  share: number
}
export type KeptKey = 'stayed' | 'paidDown' | 'invested'
export type SpentKey = 'mandatory' | 'interest' | 'optional' | 'notSplit'

export type IncomeFlow =
  | {
    /** The parts above zero, in the order they are drawn */
    kept: FlowPart<KeptKey>[]; spent: FlowPart<SpentKey>[]
    /** Spent, moved to investments or withdrawn from them beyond the income */
    taken: number
    /** income + taken: the length of the bar */
    total: number
    income: number
    /** Income minus expenses, the loan payments whole */
    net: number
    /** net and the principal paid: the kept parts less what was taken */
    saved: number
    newLoans: string[]
  }
  | { problem: 'noRate' }
  | { problem: 'linesExceed'; month: string }
  /** The period's income is below zero: there is nothing to divide */
  | { problem: 'negativeIncome' }

const KEPT: readonly KeptKey[] = ['stayed', 'paidDown', 'invested']
const SPENT: readonly SpentKey[] = ['mandatory', 'interest', 'optional', 'notSplit']

const sum = (xs: number[]) => round2(xs.reduce((a, b) => a + b, 0))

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
  const principal = of('principal'), payments = of('payments'), mandatory = of('mandatory'), optional = of('optional')
  const investedRaw = of('invested')
  const net = round2(flows.net)
  const stayedRaw = round2(net - investedRaw)

  // every part at zero or above; what would be negative was taken from somewhere
  const invested = Math.max(0, investedRaw), stayed = Math.max(0, stayedRaw)
  const taken = round2(invested + stayed - net)
  const total = round2(flows.income + taken)

  const amounts = {
    stayed, paidDown: principal, invested, mandatory, interest: round2(payments - principal), optional,
    notSplit: Math.max(0, round2(flows.expense - payments - mandatory - optional)),
  }
  // the cent the lines' own rounding leaves is the spending's: the kept parts are exact
  const largest = SPENT.reduce<SpentKey>((a, b) => (amounts[b] > amounts[a] ? b : a), 'notSplit')
  amounts[largest] = round2(amounts[largest] + total - sum(Object.values(amounts)))

  const parts = <K extends string>(from: Record<K, number>, order: readonly K[]): FlowPart<K>[] =>
    order.filter(k => from[k] > 0).map(key => ({ key, amount: from[key], share: total > 0 ? (from[key] / total) * 100 : 0 }))
  return {
    kept: parts(amounts, KEPT), spent: parts(amounts, SPENT),
    taken, total, income: round2(flows.income), net, saved: round2(net + principal), newLoans: [...new Set(known.flatMap(e => e.newLoans))],
  }
}
