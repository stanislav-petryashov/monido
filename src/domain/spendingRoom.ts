import { averagedRows, PLAN_MONTHS } from './cashflow'
import { round2 } from './fx'
import { extraForAll, missesDeadline } from './goals'
import type { FinanceSnapshot } from './types'

export type SpendingRoom =
  /** A goal no saving makes in time (its deadline has passed or is this month): what the goals need is unknown */
  | { state: 'overdue' }
  /** All a month, in the base currency; `none` — the loans and the goals take the whole income */
  | {
    state: 'none' | 'ok'
    /** The closed months the averages are of */
    months: number
    income: number
    loans: number
    /** What the goals plan puts aside: with "needed" of the Goals page when a goal is late; else the savings less its "left", which may be more than the deadlines need (the plan runs ahead with spare money) */
    goals: number
    /** income − loans − goals */
    room: number
    /** `room` a week, to two significant digits */
    perWeek: number
    /** The average expenses without the loans */
    living: number
    /** room − living: negative when the family spends more than that */
    spare: number
  }

/** "How much can we spend a month": the planning averages (`avg12m`) less the loans and what the goals need. Null — not tracked, no months with flows, or a goal without a rate. */
export function spendingRoom(s: FinanceSnapshot): SpendingRoom | null {
  const { avg12m, rows } = s.cashflow
  if (!s.trackFlows || avg12m.months === 0 || s.goals.items.some(g => g.targetBase === null || g.currentBase === null)) return null
  const saving = Math.max(0, avg12m.netPerMonth), extra = extraForAll(s, saving)
  if (extra === null && s.goals.plan.allocations.some(missesDeadline)) return { state: 'overdue' }
  const goals = round2(extra === null ? saving - Math.max(0, s.goals.plan.surplusBase ?? 0) : saving + extra)
  const loans = round2(averagedRows(rows, s.asOf.closedMonth, PLAN_MONTHS).reduce((n, r) => n + (r.loan ? r.expenseBase! : 0), 0) / avg12m.months)
  const income = avg12m.incomePerMonth
  const room = round2(income - loans - goals), living = round2(avg12m.expensePerMonth - loans)
  return { state: room > 0 ? 'ok' : 'none', months: avg12m.months, income, loans, goals, room, perWeek: Number((room * 12 / 52).toPrecision(2)), living, spare: round2(room - living) }
}
