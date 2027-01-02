import { isoDate, monthOf, monthsBetween, shiftMonth } from './dates'
import { convert, round2 } from './fx'
import type { CoastFire, FinanceSnapshot, GoalAllocation, GoalItem, GoalRow, GoalStatus, GoalsPlan, HistoryPoint, Rates } from './types'

/** The nominal yearly return the independence goal grows at when the family has not set its own (`expected_return`). */
export const ANNUAL_RETURN = 0.08
/** The highest expected return a family may set, % a year: above it the forecasts stop meaning anything */
export const MAX_EXPECTED_RETURN_PCT = 30

/**
 * The family's expected yearly return as a fraction: the `expected_return` parameter (% a year, 0 to MAX_EXPECTED_RETURN_PCT),
 * else ANNUAL_RETURN. The independence goal grows at it.
 */
export function expectedReturn(parameters: Readonly<Record<string, number>>): number {
  const pct = parameters.expected_return
  return typeof pct === 'number' && Number.isFinite(pct) && pct >= 0 && pct <= MAX_EXPECTED_RETURN_PCT ? pct / 100 : ANNUAL_RETURN
}

/** An under-funded goal the savings would take longer than this to reach is unreachable: no projected month (and no Date out of range). */
export const PROJECTION_HORIZON_MONTHS = 1200

// no lookbehind: this file is in the browser bundle and Safari before 16.4 rejects it at load
const FIRE_WORD = /(?:^|[^\p{L}\p{N}])fire(?![\p{L}\p{N}])/iu

/** Whether a goal is the financial-independence goal: "fire" as a whole word (not inside a longer run of letters or digits) in its key or its name ("Fireplace" is not). */
export function isFireGoal(g: { id: string; name: string }): boolean {
  return FIRE_WORD.test(g.id) || FIRE_WORD.test(g.name)
}

/** Whole calendar months from `today` to `targetDate` (clamped at 0); both in UTC, like every domain date. */
export function monthsUntil(targetDate: string, today: Date): number {
  return Math.max(0, monthsBetween(monthOf(isoDate(today)), monthOf(targetDate)))
}

/** What a goal may still miss and count as reached, relative to its target: the float dust of the monthly shares */
const REACHED_TOLERANCE = 1e-9

/**
 * The goal plan, month by month from the month after today up to PROJECTION_HORIZON_MONTHS; amounts in the `base` currency
 * at `rates` (today's). Each month the savings (none when negative) go to the open goals in deadline order (ties: the input
 * order), each taking at most what it still needs ÷ the months left to its deadline, this one included (a goal past its
 * deadline: all it still needs); the money no goal takes is not spread further. A goal is reached the month nothing is left
 * to collect, and takes nothing after, so its share passes to the next ones. `allocBase` is the share in the first month;
 * `requiredMonthlyBase` what is left ÷ the months to the deadline today (0 past it); `projectedDate` the month the goal is
 * reached: `on_track` by its deadline month, `at_risk` later, `unreachable` (no month) when the horizon ends first — except
 * a goal whose deadline is beyond the horizon and that got its whole share every month: `on_track` at its deadline month.
 * The independence goal (isFireGoal; the first one) also grows at `fireReturn` a year, compounded monthly, on what it holds:
 * it is reached, and stops taking, the month that value reaches its target. So it needs less than an even split, only what
 * that growth leaves (monthlyNeed); it also takes what no
 * goal needs that month, up to the even split, which brings its date forward. `shares` is each goal's share month by month
 * (index 0 is the month after today) up to the month it is reached or the horizon.
 * `cut` lowers the savings of the first `cut.months` months by `cut.perMonthBase` (a new loan's payment over its term; the pool
 * never below 0); `monthlySavingsBase` and the surplus stay the savings without it. Goals whose currency has no rate are left
 * out; the snapshot warns about them.
 */
export function allocateGoals(
  goals: GoalRow[], monthlySavingsBase: number, today: Date, rates: Rates, base: string,
  cut: { perMonthBase: number; months: number } = { perMonthBase: 0, months: 0 }, fireReturn: number,
): GoalsPlan {
  const { plans, sim, pool } = simulate(goals, monthlySavingsBase, today, rates, base, cut, fireReturn)
  const thisMonth = monthOf(isoDate(today))
  const allocations: GoalAllocation[] = sim.map(({ b, reachedAt, first, onSchedule, shares }) => {
    let status: GoalAllocation['status']
    let projectedDate: string | null = null
    if (b.done) status = 'done'
    else if (reachedAt !== null) {
      status = reachedAt <= b.months ? 'on_track' : 'at_risk'
      projectedDate = shiftMonth(thisMonth, reachedAt)
    } else if (b.months > PROJECTION_HORIZON_MONTHS && onSchedule && pool > 0) {
      // funded at its share every month of the horizon: the same share reaches it at its deadline
      status = 'on_track'
      projectedDate = shiftMonth(thisMonth, b.months)
    } else status = 'unreachable'
    // half a cent: a share below it is no share
    const reason: GoalAllocation['unreachableReason'] = status !== 'unreachable' ? undefined
      : pool <= 0 && cut.months === 0 ? 'no_savings' : shares.every(v => v < 0.005) ? 'taken_ahead' : 'over_horizon'
    return {
      goal: b.g,
      progressPct: b.targetBase > 0 ? (b.currentBase / b.targetBase) * 100 : 0,
      monthsToDeadline: b.months,
      requiredMonthlyBase: b.required,
      allocBase: first,
      shares,
      status,
      projectedDate,
      ...(reason ? { unreachableReason: reason } : {}),
    }
  })

  const totalRequiredBase = plans.reduce((s, b) => s + b.required, 0)
  const surplus = monthlySavingsBase - totalRequiredBase
  return {
    allocations, totalRequiredBase, monthlySavingsBase,
    surplusBase: surplus < 0 ? surplus : Math.max(0, monthlySavingsBase - allocations.reduce((s, a) => s + a.allocBase, 0)),
  }
}

/**
 * What the independence goal holds month by month on a plan: index 0 today (`pv`), then the month before × (1 + `annualReturn`/12)
 * plus that month's share (none after the shares end), up to `months` months ahead.
 */
export function fireValues(pv: number, shares: number[], annualReturn: number, months: number): number[] {
  const out = [pv]
  let value = pv
  for (let n = 1; n <= months; n++) {
    value = value * (1 + annualReturn / 12) + (shares[n - 1] ?? 0)
    out.push(value)
  }
  return out
}

/** Whether the plan misses the goal's deadline: reached later, or never */
export const missesDeadline = (a: Pick<GoalAllocation, 'status'>): boolean => a.status === 'at_risk' || a.status === 'unreachable'

/** The plan while the savings are unknown (income and expenses not tracked): what the goals need, no shortfall, no pace. */
export function unknownSavingsPlan(plan: GoalsPlan): GoalsPlan {
  return {
    ...plan,
    monthlySavingsBase: null,
    surplusBase: null,
    allocations: plan.allocations.map(a => ({ ...a, allocBase: 0, shares: [], status: a.status === 'done' ? 'done' : null, projectedDate: null })),
  }
}

/**
 * The snapshot's goals in its base currency, as the advisor builds them, for plans run on the client with `{}` rates: target and
 * saved are the items' base amounts; a goal without a rate (no base amount) is left out, as allocateGoals leaves it out.
 */
export function goalsInBase(items: GoalItem[], base: string): GoalRow[] {
  return items.flatMap(g => g.targetBase === null || g.currentBase === null ? [] : [{
    id: g.id, name: g.name, target: g.targetBase, current: g.currentBase, target_date: g.target_date, emoji: g.emoji, currency: base,
  }])
}

/** Binary search steps of savingToMeet: the bound halves 50 times, far below a cent */
const MEET_STEPS = 50

/**
 * The smallest monthly saving with which the plan (allocateGoals, the same arguments) reaches every one of `ids` by its
 * deadline (`on_track` or done already): a binary search between 0 and what the goals up to the last of them in the plan need
 * a month (a goal past its deadline: all it still needs), which always makes it. Null: they all make it now, none is in the
 * plan (no rate), the savings are unknown, or even that bound does not make it (a goal past its deadline is late whatever is saved).
 */
export function savingToMeet(goals: GoalRow[], ids: string[], saving: number | null, today: Date, rates: Rates, base: string, fireReturn: number): number | null {
  if (saving === null) return null
  const wanted = (list: GoalAllocation[]) => list.filter(a => ids.includes(a.goal.id))
  const makes = (s: number) => !wanted(allocateGoals(goals, s, today, rates, base, undefined, fireReturn).allocations).some(missesDeadline)
  const { allocations } = allocateGoals(goals, saving, today, rates, base, undefined, fireReturn)
  if (!wanted(allocations).some(missesDeadline)) return null
  const at = allocations.findLastIndex(a => ids.includes(a.goal.id))
  const bound = allocations.slice(0, at + 1).reduce((s, a) => {
    if (a.status === 'done') return s
    if (a.monthsToDeadline > 0) return s + a.requiredMonthlyBase
    return s + Math.max(0, (convert(a.goal.target - a.goal.current, a.goal.currency, base, rates) ?? 0))
  }, 0)
  if (!makes(bound)) return null
  let lo = 0, hi = bound
  for (let k = 0; k < MEET_STEPS; k++) {
    const mid = (lo + hi) / 2
    if (makes(mid)) hi = mid
    else lo = mid
  }
  return hi
}

/** What to add to `saving` a month so that every goal makes its deadline, rounded up: Overview and Goals say the same figure; null as in savingToMeet */
export function extraForAll(s: Pick<FinanceSnapshot, 'asOf' | 'goals' | 'baseCurrency' | 'expectedReturn'>, saving: number | null): number | null {
  const goals = goalsInBase(s.goals.items, s.baseCurrency)
  const meets = savingToMeet(goals, goals.map(g => g.id), saving, new Date(`${s.asOf.today}T12:00:00Z`), {}, s.baseCurrency, s.expectedReturn)
  return meets === null || saving === null ? null : roundedUp(meets - saving)
}

/** What a goal gets a month from `month` on */
export interface ShareStage { month: string; perMonthBase: number }

/**
 * A goal's `shares` (index 0 the month after `thisMonth`) as the amounts it settles on: the first month's, then each later one
 * that lasts two months or more and differs by over 1%. A one-month amount in between (a nearer goal passing on what it
 * leaves, the last remainder) is no stage, unless it is all the goal ever gets.
 */
export function shareStages(shares: number[], thisMonth: string): ShareStage[] {
  const same = (a: number, b: number) => Math.abs(a - b) <= Math.max(SHARE_CENT, b * 0.01)
  let last: ShareStage = { month: shiftMonth(thisMonth, 1), perMonthBase: shares[0] ?? 0 }
  const stages = [last]
  shares.forEach((v, i) => {
    const next = shares[i + 1]
    if (i > 0 && next !== undefined && same(next, v) && !same(v, last.perMonthBase)) stages.push(last = { month: shiftMonth(thisMonth, i + 1), perMonthBase: v })
  })
  const only = shares.findIndex(v => v > SHARE_CENT)
  if (stages.length === 1 && only > 0) stages.push({ month: shiftMonth(thisMonth, only + 1), perMonthBase: shares[only]! })
  return stages
}

/** The goal's planned contributions with no end: past the month the plan reaches it, the last whole one goes on (the reaching month's is only what was left) */
function plannedShare(shares: number[]): (i: number) => number {
  const last = shares.length - 1
  const lasting = Math.max(shares[last] ?? 0, shares[last - 1] ?? 0)
  return i => (i < last ? shares[i]! : lasting)
}

/** A goal at one pace: what it holds month by month (index 0 now) up to the month it is reached; `month` null: not within the horizon */
export interface GoalPace { values: number[]; month: string | null }

/**
 * One goal saved for at its planned contributions plus `extra` a month (negative: less, never below nothing), the other goals
 * left as they are. It grows at `annualReturn` compounded monthly (0 for a goal other than independence). With `extra` 0 it is
 * reached in the plan's own month.
 */
export function goalPace(held: number, target: number, shares: number[], annualReturn: number, thisMonth: string, extra: number): GoalPace {
  const planned = plannedShare(shares)
  const growth = 1 + annualReturn / 12
  const values = [held]
  for (let n = 1, value = held; n <= PROJECTION_HORIZON_MONTHS; n++) {
    value = value * growth + Math.max(0, planned(n - 1) + extra)
    values.push(value)
    if (value >= target * (1 - REACHED_TOLERANCE)) return { values, month: shiftMonth(thisMonth, n) }
  }
  return { values, month: null }
}

/** What to add to the goal's planned contributions every month to hold its target in `months`; null: no month is left, or they make it already */
export function extraToMeet(held: number, target: number, shares: number[], annualReturn: number, months: number): number | null {
  if (months <= 0) return null
  const planned = plannedShare(shares)
  const reached = fireValues(held, Array.from({ length: months }, (_, i) => planned(i)), annualReturn, months)[months]!
  return reached >= target * (1 - REACHED_TOLERANCE) ? null : monthlyNeed(0, target - reached, months, annualReturn)
}

/** An amount to save, rounded up to two significant figures: 31 512 → 32 000, 385 → 390 */
export function roundedUp(amount: number): number {
  if (amount <= 0) return 0
  const unit = Math.max(1, 10 ** (Math.floor(Math.log10(amount)) - 1))
  return Math.ceil(amount / unit - REACHED_TOLERANCE) * unit
}

/** Three round amounts (1, 2.5 or 5 × 10ⁿ) to add to a contribution or take off it: the middle one is about a third of it */
export function paceSteps(contribution: number): [number, number, number] {
  const third = Math.max(10, contribution / 3)
  const exp = Math.floor(Math.log10(third))
  const nice = [exp - 1, exp, exp + 1].flatMap(e => [1, 2.5, 5].map(k => k * 10 ** e))
  const at = nice.findLastIndex(v => v <= third * (1 + REACHED_TOLERANCE))
  // the third lies within the middle decade: both neighbours exist
  return [nice[at - 1]!, nice[at]!, nice[at + 1]!]
}

/**
 * What a goal gets from the plan by month (its `shares`, index 0 the month after `thisMonth`): `now`, the first month's
 * share; `later` — the first later month its share changes (a nearer goal reached passes its share on) with that share
 * and the one of the month after (the first is short when the nearer goal took part of it); null — it does not change.
 */
export function shareSteps(shares: number[], thisMonth: string): { now: number; later: { month: string; perMonthBase: number; next: number | null } | null } {
  const now = shares[0] ?? 0
  // the last share is only what the target still lacked, not a new pace
  const last = shares.findLastIndex(v => v > SHARE_CENT)
  const i = shares.findIndex((v, k) => k > 0 && !(k === last && v < (shares[k - 1] ?? 0)) && v > SHARE_CENT && Math.abs(v - now) > SHARE_CENT)
  const changed = shares[i]
  return { now, later: changed === undefined ? null : { month: shiftMonth(thisMonth, i + 1), perMonthBase: changed, next: shares[i + 1] ?? null } }
}
/** Half a cent: shares that differ by less are the same on the page */
const SHARE_CENT = 0.005

/**
 * When the plan of allocateGoals (the same arguments) starts paying into `goalId`, and how much a month then: the first
 * month it gets money, 'YYYY-MM', and the larger of what it gets that month and the next (the first is short when a nearer
 * goal is reached that same month and passes on only what it leaves). Null — it never gets any, it is reached already or
 * it is not in the plan.
 */
export function firstShare(
  goals: GoalRow[], monthlySavingsBase: number, today: Date, rates: Rates, base: string,
  cut: { perMonthBase: number; months: number }, goalId: string, fireReturn: number,
): { month: string; perMonthBase: number } | null {
  const { sim } = simulate(goals, monthlySavingsBase, today, rates, base, cut, fireReturn)
  const s = sim.find(x => x.b.g.id === goalId)
  if (!s || s.startAt === null) return null
  return { month: shiftMonth(monthOf(isoDate(today)), s.startAt), perMonthBase: Math.max(s.startTake, s.nextTake) }
}

/** The payment at each month's end that, with what is held growing at `annualReturn` compounded monthly, makes `target` in `months` */
function monthlyNeed(held: number, target: number, months: number, annualReturn: number): number {
  const i = annualReturn / 12
  if (1 + i <= 1) return Math.max(0, target - held) / months
  const grown = (1 + i) ** months
  // a term long enough to overflow: growth alone makes it
  return Number.isFinite(grown) ? Math.max(0, (target - held * grown) * i / (grown - 1)) : 0
}

/** The month-by-month run behind allocateGoals and firstShare: the goals in funding order and what each got. */
function simulate(
  goals: GoalRow[], monthlySavingsBase: number, today: Date, rates: Rates, base: string,
  cut: { perMonthBase: number; months: number }, fireReturn: number,
) {
  const fireId = goals.find(isFireGoal)?.id
  const growth = 1 + fireReturn / 12
  const plans = goals
    .map(g => ({ g, targetBase: convert(g.target, g.currency, base, rates), currentBase: convert(g.current, g.currency, base, rates) }))
    .filter((b): b is { g: GoalRow; targetBase: number; currentBase: number } => b.targetBase !== null && b.currentBase !== null)
    // Array.prototype.sort is stable: the same deadline keeps the input order
    .sort((a, b) => a.g.target_date.localeCompare(b.g.target_date))
    .map(({ g, targetBase, currentBase }) => {
      const months = monthsUntil(g.target_date, today)
      const remainingBase = Math.max(0, targetBase - currentBase)
      const done = currentBase >= targetBase
      const required = done || months <= 0 ? 0 : g.id === fireId ? monthlyNeed(currentBase, targetBase, months, fireReturn) : remainingBase / months
      return { g, targetBase, currentBase, months, remainingBase, done, required }
    })

  const pool = Math.max(0, monthlySavingsBase)
  const poolOf = (n: number) => (n <= cut.months ? Math.max(0, monthlySavingsBase - cut.perMonthBase) : pool)
  const sim = plans.map(b => ({
    b, left: b.remainingBase, reachedAt: b.done ? 0 : null as number | null, first: 0, onSchedule: true,
    // the first month with money and what it got then and the month after
    startAt: null as number | null, startTake: 0, nextTake: 0,
    // the share of each month; the independence goal's value with its return (the others: unused)
    shares: [] as number[], fire: b.g.id === fireId, value: b.currentBase,
  }))
  for (let n = 1; n <= PROJECTION_HORIZON_MONTHS; n++) {
    let free = poolOf(n)
    let open = false
    const evenShare = (s: (typeof sim)[number]) => s.left / Math.max(1, s.b.months - n + 1)
    const shareOf = (s: (typeof sim)[number]) => (s.fire && n <= s.b.months ? monthlyNeed(s.value, s.b.targetBase, s.b.months - n + 1, fireReturn) : evenShare(s))
    const spare = Math.max(0, sim.reduce((rest, s) => (s.reachedAt === null ? rest - shareOf(s) : rest), free))
    sim.forEach(s => {
      const { b } = s
      if (s.reachedAt !== null) return
      const share = shareOf(s)
      const take = Math.min(free, s.fire ? Math.min(share + spare, evenShare(s)) : share)
      if (take < share * (1 - REACHED_TOLERANCE)) s.onSchedule = false
      if (n === 1) s.first = take
      if (s.startAt === null && take > b.targetBase * REACHED_TOLERANCE) { s.startAt = n; s.startTake = take }
      else if (s.startAt === n - 1) s.nextTake = take
      s.left -= take
      free -= take
      s.shares.push(take)
      if (s.fire) s.value = s.value * growth + take
      if (s.fire ? s.value >= b.targetBase * (1 - REACHED_TOLERANCE) : s.left <= b.targetBase * REACHED_TOLERANCE) s.reachedAt = n
      else open = true
    })
    // every goal reached, or nothing to share now or later (and no return to grow on): no later month changes anything
    const growing = fireReturn > 0 && sim.some(s => s.fire && s.reachedAt === null && s.value > 0)
    if (!open || (pool === 0 && n >= cut.months && !growing)) break
  }
  return { plans, sim, pool }
}

/**
 * What the open goals ahead of `goalId` in the plan (a nearer or the same deadline, funded first) take from the monthly
 * savings now, and the month the last of them is reached — a nearer goal that takes nothing now but is funded once another is
 * reached counts too; `untilMonth` null — one of them is never reached, so it takes savings to the end of the horizon. Null —
 * they take nothing now or later (nothing saved), or the goal is the first or not in the plan.
 */
export function savingsTakenAhead(plan: GoalsPlan, goalId: string): { perMonthBase: number; untilMonth: string | null } | null {
  const at = plan.allocations.findIndex(a => a.goal.id === goalId)
  const ahead = plan.allocations.slice(0, Math.max(0, at)).filter(a => a.status !== 'done')
  const perMonthBase = ahead.reduce((s, a) => s + a.allocBase, 0)
  const reached = ahead.map(a => a.projectedDate).filter((m): m is string => m !== null)
  if (perMonthBase <= 0 && reached.length === 0) return null
  return {
    perMonthBase,
    untilMonth: reached.length < ahead.length ? null : reached.reduce((a, b) => (b > a ? b : a)),
  }
}

/** A goal whose projected month or status the scenario changes; `before`/`after` are 'YYYY-MM' (null — not reached); the proposed goal has `statusBefore: null` */
export interface GoalShift {
  goalId: string; name: string; before: string | null; after: string | null; shiftMonths: number | null; statusBefore: GoalStatus | null; statusAfter: GoalStatus
  /** The proposed goal only: what it needs a month, from next month, to make its date, in the base currency (due this month: all of it) */
  requiredMonthly?: number
  /**
   * The proposed goal only, whenever goals with a nearer or the same deadline (existing goals first) take savings ahead of it,
   * on track or not: what they take a month now, and the month the last of them is reached; `untilMonth` null — one of them
   * is never reached
   */
  takenAhead?: { perMonth: number; untilMonth: string | null }
  /**
   * The proposed goal only: when the plan starts paying into it ('YYYY-MM', the first month it gets money) and what it gets
   * a month then, in the base currency; null — it never gets any. Absent in evaluations stored before it existed.
   */
  firstShare?: { month: string; perMonth: number } | null
}
/**
 * Goals whose projected month or status differs between the plans, and the proposed goal (`proposedId`; the advisor's
 * scenario, the Goals page's draft) itself, in the order of the plan
 * after; the proposed goal with the contribution it needs, what the nearer goals take ahead of it, when they take anything,
 * and `first` — when the plan starts paying into it and how much (firstShare).
 */
export function goalShifts(before: GoalsPlan, after: GoalsPlan, first: { month: string; perMonthBase: number } | null, proposedId: string): GoalShift[] {
  const shifts: GoalShift[] = []
  for (const a of after.allocations) {
    const b = before.allocations.find(x => x.goal.id === a.goal.id)
    if (b && b.projectedDate === a.projectedDate && b.status === a.status) continue
    if (!b && a.goal.id !== proposedId) continue
    const from = b?.projectedDate ?? null
    const shift: GoalShift = {
      goalId: a.goal.id, name: a.goal.name, before: from, after: a.projectedDate,
      shiftMonths: from !== null && a.projectedDate !== null ? monthsBetween(from, a.projectedDate) : null,
      // allocateGoals always weighs a status: null is only the snapshot's plan with unknown savings
      statusBefore: b?.status ?? null, statusAfter: a.status!,
    }
    if (a.goal.id === proposedId) {
      // the proposed goal is in the base currency; due this month, it has no month left to spread over
      shift.requiredMonthly = round2(a.monthsToDeadline > 0 ? a.requiredMonthlyBase : Math.max(0, a.goal.target - a.goal.current))
      const ahead = savingsTakenAhead(after, proposedId)
      if (ahead) shift.takenAhead = { perMonth: round2(ahead.perMonthBase), untilMonth: ahead.untilMonth }
      shift.firstShare = first && { month: first.month, perMonth: round2(first.perMonthBase) }
    }
    shifts.push(shift)
  }
  return shifts
}

/** The first month a goal gets money from the plan ('YYYY-MM'); null — never in its shares */
const startOf = (shares: number[], thisMonth: string): string | null => {
  const i = shares.findIndex(v => v > SHARE_CENT)
  return i < 0 ? null : shiftMonth(thisMonth, i + 1)
}

/** A goal the draft moves: the month it is reached and the first month it gets money, before and after */
export interface PreviewMove {
  goalId: string; name: string
  before: string | null; after: string | null
  startBefore: string | null; startAfter: string | null
  statusAfter: GoalStatus
}

/** What a goal being edited or created does to the plan, before it is saved; `noRate` — its currency has no rate here */
export type PlanPreview = { noRate: true } | {
  noRate: false
  /** What it needs a month to make its deadline */
  need: number
  /** Its place in the plan, 1 the nearest deadline */
  order: number
  /** null — the saving is unknown: only the need is known */
  plan: {
    steps: ReturnType<typeof shareSteps>
    status: GoalStatus
    projectedDate: string | null
    /** Nothing is saved at all: it is not that other goals take the money */
    noSavings: boolean
    /** The other goals whose month or first month with money moves (goalShifts, with the first months) */
    moves: PreviewMove[]
  } | null
}

/**
 * The plan with a draft goal (one being edited replaces its stored row by `draft.id`; a new one is added), run as the
 * advisor runs it: on base amounts with `{}` rates. `goals` are already in `base` (goalsInBase); the draft is converted
 * with `rates`. `saving` null — unknown: only the need and the place in the plan. `fireReturn` is the family's expected
 * return, as on the page.
 */
export function planPreview(goals: GoalRow[], draft: GoalRow, saving: number | null, today: Date, rates: Rates, base: string, fireReturn: number): PlanPreview {
  const target = convert(draft.target, draft.currency, base, rates)
  const current = convert(draft.current, draft.currency, base, rates)
  if (target === null || current === null) return { noRate: true }
  const inBase: GoalRow = { ...draft, target, current, currency: base }
  const others = goals.filter(g => g.id !== draft.id)
  const withDraft = [...others, inBase]
  const after = allocateGoals(withDraft, Math.max(0, saving ?? 0), today, {}, base, undefined, fireReturn)
  const at = after.allocations.findIndex(a => a.goal.id === draft.id)
  // allocateGoals drops only a goal without a rate, and the draft is already in base: the plan holds it
  const a = after.allocations[at]!
  if (saving === null) return { noRate: false, need: a.requiredMonthlyBase, order: at + 1, plan: null }
  const before = allocateGoals(goals, Math.max(0, saving), today, {}, base, undefined, fireReturn)
  const thisMonth = monthOf(isoDate(today))
  const shifted = new Set(goalShifts(before, after, null, draft.id).map(s => s.goalId))
  const moves = after.allocations.flatMap((x): PreviewMove[] => {
    const b = before.allocations.find(y => y.goal.id === x.goal.id)
    if (!b || x.goal.id === draft.id) return []
    const startBefore = startOf(b.shares, thisMonth), startAfter = startOf(x.shares, thisMonth)
    if (!shifted.has(x.goal.id) && startBefore === startAfter) return []
    return [{ goalId: x.goal.id, name: x.goal.name, before: b.projectedDate, after: x.projectedDate, startBefore, startAfter, statusAfter: x.status! }]
  })
  return {
    noRate: false, need: a.requiredMonthlyBase, order: at + 1,
    plan: { steps: shareSteps(a.shares, thisMonth), status: a.status!, projectedDate: a.projectedDate, noSavings: a.unreachableReason === 'no_savings', moves },
  }
}

export function computeCoastFire(currentNwBase: number, fireTargetBase: number, annualReturn: number, monthsToDeadline: number): CoastFire {
  const r = annualReturn / 12
  const coastNumberBase = fireTargetBase / Math.pow(1 + r, Math.max(0, monthsToDeadline))
  return {
    reached: currentNwBase >= coastNumberBase,
    gapBase: Math.max(0, coastNumberBase - currentNwBase),
  }
}

/** Growth over fewer months says nothing about a year: two good months would double the money every year */
export const MIN_CAGR_MONTHS = 12

/** Net worth growth per year from the first point to the last, MIN_CAGR_MONTHS apart or more; null when either is a `partial` month (its net worth unknown) */
export function computeCagr(history: HistoryPoint[], partial: ReadonlySet<string>): number | null {
  const first = history[0], last = history.at(-1)
  if (history.length < 2 || !first || !last) return null
  if (partial.has(monthOf(first.date)) || partial.has(monthOf(last.date))) return null
  const months = monthsBetween(monthOf(first.date), monthOf(last.date))
  if (months < MIN_CAGR_MONTHS || first.netWorth <= 0 || last.netWorth <= 0) return null
  return Math.pow(last.netWorth / first.netWorth, 12 / months) - 1
}

export function requiredCagr(currentNwBase: number, fireTargetBase: number, monthsToDeadline: number): number | null {
  if (currentNwBase <= 0 || monthsToDeadline <= 0) return null
  return Math.pow(fireTargetBase / currentNwBase, 1 / (monthsToDeadline / 12)) - 1
}

/**
 * What one unit of `month` is worth in `last`'s money at a yearly inflation of `ratePct` %: (1 + rate)^(months / 12). The net
 * worth chart's "in today's money" line; a year's change on it is realReturn of the nominal change.
 */
export function todaysMoneyFactor(month: string, last: string, ratePct: number): number {
  return (1 + ratePct / 100) ** (monthsBetween(month, last) / 12)
}

export function realReturn(nominal: number, inflation: number): number {
  return (1 + nominal) / (1 + inflation) - 1
}
