import { shiftMonth } from './dates'
import { round2 } from './fx'

export interface AccountStats {
  /** The balance at the end of `lastMonth`; null — the account has no row there */
  last: number | null
  /** Against the month before; null — no row then */
  monthChange: number | null
  /** Against the balance 12 months before `lastMonth`; null — no row then */
  yearChange: number | null; yearPct: number | null
  /** Any month with a non-zero income or expense */
  hasFlows: boolean
}

const pct = (change: number | null, base: number | undefined) => (change === null || !base ? null : (change / Math.abs(base)) * 100)

/**
 * What the account's detail shows, from its month-end balances and monthly flows in its own currency. Months after
 * `lastMonth` (the last closed month) are not counted.
 */
export function accountStats(
  balances: { month: string; value: number }[], flows: { month: string; income: number; expense: number }[], lastMonth: string,
): AccountStats {
  const bal = new Map(balances.filter(b => b.month <= lastMonth).map(b => [b.month, b.value]))
  const last = bal.get(lastMonth) ?? null
  /** The change to `lastMonth` from the balance `ago` months before it */
  const since = (ago: number) => {
    const then = bal.get(shiftMonth(lastMonth, -ago))
    return last === null || then === undefined ? null : round2(last - then)
  }
  const yearChange = since(12)
  return {
    last, monthChange: since(1),
    yearChange, yearPct: pct(yearChange, bal.get(shiftMonth(lastMonth, -12))),
    hasFlows: flows.some(f => f.month <= lastMonth && (f.income !== 0 || f.expense !== 0)),
  }
}
