// The Goals page's model: each goal with what the plan (the snapshot's goals.plan, computed by the domain) says about it,
// in the plan's order, the goals without a rate last. Selection, finding and figures read it; nothing here sums rows.
import { oneOffIncome, PLAN_MONTHS } from '../../domain/cashflow'
import { round2 } from '../../domain/fx'
import { isoDate, monthOf, shiftMonth } from '../../domain/dates'
import { fireValues, isFireGoal, missesDeadline, shareStages, type ShareStage } from '../../domain/goals'
import type { FinanceSnapshot, GoalAllocation, GoalItem, GoalsPlan, Rates } from '../../domain/types'
import { cashflowView } from '../../lib/snapshotSelectors'

export interface GoalLine {
  id: string
  name: string
  item: GoalItem
  /** The plan's allocation; null — the goal's currency has no rate, so it is not in the plan */
  alloc: GoalAllocation | null
  isFire: boolean
  /** The place in the plan, 1 the nearest deadline; null — not in the plan */
  order: number | null
  /** What the plan gives it a month, stage by stage (shareStages); null — the savings are unknown or not in the plan */
  stages: ShareStage[] | null
  /** What it holds by its deadline month on the plan (independence: with its return); null — unknown */
  atDeadline: number | null
  /** The deadline of a goal not reached yet has come: it is this month, or has passed; null — ahead, reached, or not in the plan */
  due: 'thisMonth' | 'passed' | null
}

/** The share of the target saved, % (at most all of it); without a rate, from the goal's own amounts */
export const progressOf = ({ alloc, item }: GoalLine): number => Math.min(100, alloc?.progressPct ?? (item.target > 0 ? (item.current / item.target) * 100 : 0))

/** The goals plan uses the snapshot's day, independent of the browser clock. */
export const planToday = (s: FinanceSnapshot): Date => new Date(`${s.asOf.today}T12:00:00Z`)

/** The plan's month 0: the snapshot's month */
export const thisMonth = (s: FinanceSnapshot): string => monthOf(isoDate(planToday(s)))

/**
 * The goals in the plan's order, then the ones outside it (no rate). `plan` — another run of the plan (the page's "what if
 * we saved X a month"); the independence goal's amount by its deadline is then grown at the family's expected return on that plan's shares,
 * as fireSummary does for the snapshot's.
 */
export function goalLines(s: FinanceSnapshot, month: string, plan: GoalsPlan = s.goals.plan): GoalLine[] {
  const known = plan.monthlySavingsBase !== null
  const fire = s.goals.fire
  const own = plan === s.goals.plan
  const inPlan = plan.allocations.map((a, i): GoalLine => {
    const item = s.goals.items.find(g => g.id === a.goal.id) ?? { ...a.goal, targetBase: null, currentBase: null }
    const isFire = fire?.goalId === a.goal.id
    const current = item.currentBase ?? 0
    const deadline = monthOf(a.goal.target_date)
    return {
      due: a.status === 'done' || deadline > month ? null : deadline === month ? 'thisMonth' : 'passed',
      id: a.goal.id, name: a.goal.name, item, alloc: a, isFire, order: i + 1,
      stages: known ? shareStages(a.shares, month) : null,
      atDeadline: !known ? null
        : isFire ? (own ? fire?.atDeadlineBase ?? null : fireValues(current, a.shares, s.expectedReturn, a.monthsToDeadline)[a.monthsToDeadline])
          : fireValues(current, a.shares, 0, a.monthsToDeadline)[a.monthsToDeadline],
    }
  })
  const outside = s.goals.items.filter(g => !inPlan.some(l => l.id === g.id))
    .map((item): GoalLine => ({ id: item.id, name: item.name, item, alloc: null, isFire: isFireGoal(item), order: null, stages: null, atDeadline: null, due: null }))
  return [...inPlan, ...outside]
}

/** The goal the page opens on: the first one off track (late or never reached), else the first */
export function defaultGoal(lines: GoalLine[]): string | null {
  const off = lines.find(l => l.alloc && missesDeadline(l.alloc))
  return (off ?? lines[0])?.id ?? null
}

/** The closed months the saving is the average of (`cashflow.avg12m`: the last PLAN_MONTHS up to the closed month, a rateless month left out), with what each month left of its regular income */
export function averageMonths(s: FinanceSnapshot): { month: string; net: number }[] {
  const end = s.asOf.closedMonth
  if (!end || !s.trackFlows) return []
  const start = shiftMonth(end, -(PLAN_MONTHS - 1))
  const oneOff = new Map(s.income.months.map(m => [m.month, oneOffIncome(m)]))
  return cashflowView(s, '1y').monthlyTrend.flatMap(r => (r.month >= start && r.month <= end && r.net !== null ? [{ month: r.month, net: round2(r.net - (oneOff.get(r.month) ?? 0)) }] : []))
}

/**
 * The rates the page knows today, per USD: the base currency's (`s.rates`, 1 for USD) and, through it, each goal currency's
 * from the goal's own base amounts. A draft in another currency has none: its preview says so.
 */
export function knownRates(s: FinanceSnapshot): Rates {
  const base = s.baseCurrency === 'USD' ? 1 : s.rates?.perUsd
  if (base === undefined) return {}
  const known = s.goals.items.filter(g => g.targetBase !== null && g.targetBase > 0 && g.target > 0)
  return Object.fromEntries([[s.baseCurrency, base], ...known.map(g => [g.currency, base * (g.target / g.targetBase!)])])
}
