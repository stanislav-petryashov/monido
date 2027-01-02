import { averagedRows, PLAN_MONTHS, planYear, ratelessLoans } from './cashflow'
import { round2 } from './fx'
import { allocateGoals, extraForAll, goalsInBase } from './goals'
import { SHARED_MEMBER } from './names'
import type { FinanceSnapshot } from './types'

/** All a month, in the base currency */
export interface SpendingRoom {
  /** The closed months the averages are of */
  months: number
  income: number
  /** The payments of the loans running now */
  loans: number
  /** What the goals plan puts aside: with "needed" of the Goals page when a goal is late; else the savings less its "left", which may be more than the deadlines need (the plan runs ahead with spare money) */
  goals: number
  /** income − loans − goals; zero or less — the loans and the goals take the whole income */
  room: number
  /** `room` a week, to two significant digits */
  perWeek: number
  /** The average expenses without the loans */
  living: number
  /** room − living: negative when the family spends more than that */
  spare: number
  /** Goals past their deadline or due this month, by name: no saving makes them, so they are not in `goals` */
  overdue: string[]
  /** `living` by whose account it left, in the family's order; joint and nobody's spending is one line, the last. */
  people: { member: string; living: number }[]
}

/** "How much can we spend a month": the planning averages (`planYear`) less the loans and what the goals need. Null — not tracked, no months with flows, or a goal or a loan without a rate. */
export function spendingRoom(s: FinanceSnapshot): SpendingRoom | null {
  const { months, income, loans, living, net } = planYear(s)
  if (!s.trackFlows || months === 0 || ratelessLoans(s.openLoans).length > 0 || s.goals.items.some(g => g.targetBase === null || g.currentBase === null)) return null
  const late = new Set(s.goals.plan.allocations.filter(a => a.status !== 'done' && a.monthsToDeadline === 0).map(a => a.goal.id))
  const items = s.goals.items.filter(g => !late.has(g.id)), saving = Math.max(0, net)
  const extra = extraForAll({ ...s, goals: { ...s.goals, items } }, saving)
  const today = new Date(`${s.asOf.today}T12:00:00Z`)
  // every goal is on time: what the plan gives them, which may be more than the deadlines need
  const goals = round2(extra !== null ? saving + extra
    : saving - Math.max(0, allocateGoals(goalsInBase(items, s.baseCurrency), saving, today, {}, s.baseCurrency, undefined, s.expectedReturn).surplusBase ?? 0))
  const rows = averagedRows(s.cashflow.rows, s.asOf.closedMonth, PLAN_MONTHS)
  const room = round2(income - loans - goals)
  const spent = new Map(s.members.filter(m => m !== SHARED_MEMBER).map(m => [m, 0]))
  let joint = 0
  for (const r of rows) {
    if (r.loan) continue
    if (r.member === '' || r.member === SHARED_MEMBER) joint += r.expenseBase!
    else spent.set(r.member, (spent.get(r.member) ?? 0) + r.expenseBase!)
  }
  // whose account paid a loan that has no line of its own is not known: it is taken from everyone in proportion
  const own = living + s.cashflow.loansInExpenses > 0 ? living / (living + s.cashflow.loansInExpenses) : 1
  const people = [...spent, [SHARED_MEMBER, joint] as const].map(([member, sum]) => ({ member, living: round2(sum / months * own) })).filter(p => p.living > 0)
  return {
    months, income, loans, goals, room, perWeek: Number((room * 12 / 52).toPrecision(2)), living, spare: round2(room - living),
    overdue: s.goals.items.filter(g => late.has(g.id)).map(g => g.name),
    people,
  }
}

/** A whole amount shared out in proportion to the weights, in whole units; the largest share takes the rounding */
export function shareOut(total: number, weights: number[]): number[] {
  const all = weights.reduce((a, b) => a + b, 0)
  const shares = weights.map(w => Math.round(total * w / all))
  shares[weights.indexOf(Math.max(...weights))]! += total - shares.reduce((a, b) => a + b, 0)
  return shares
}
