import { fundExpense } from './cashflow'
import { shiftMonth } from './dates'
import { round2 } from './fx'
import { CUSHION_GOAL_MONTHS } from './health'
import type { AccountValue, SavingsSummary } from './types'

/** What the family said of an account in a closed month, in the account's own currency; it holds until the next answer. */
export interface AvailabilityAssessment {
  month: string; name: string; member: string; currency: string; balance: number
  available: boolean; reserve: number; goals: number; commitments: number
}

export function validAssessment(a: AvailabilityAssessment): boolean {
  const amounts = [a.reserve, a.goals, a.commitments]
  return Number.isFinite(a.balance) && a.balance >= 0 && amounts.every(x => Number.isFinite(x) && x >= 0)
    && amounts.reduce((sum, x) => sum + x, 0) <= a.balance + 1e-8
    && (a.available || amounts.every(x => x === 0))
}

type AccountRef = Pick<AccountValue, 'name' | 'member' | 'currency'>

/**
 * What the family says about an account in a month. "Available or not" is the newest answer's, whatever its month, so
 * changing it moves the whole history and makes no jump inside it; the amounts are those told by that month. Null — no
 * answer, or the newest is about another currency.
 */
export function answerFor(account: AccountRef, answers: readonly AvailabilityAssessment[], month: string): AvailabilityAssessment | null {
  const own = answers.filter(a => a.name === account.name && a.member === account.member).toSorted((a, b) => a.month.localeCompare(b.month))
  const newest = own.at(-1)
  if (!newest || newest.currency !== account.currency) return null
  const told = own.findLast(a => a.month <= month)
  const { reserve, goals, commitments } = newest.available && told?.currency === account.currency ? told : { reserve: 0, goals: 0, commitments: 0 }
  return { ...newest, reserve, goals, commitments }
}

/** Whether the account's money can be taken at once: as the family said, else a bank account's can and no other's */
export const countsAtHand = (account: AccountRef & Pick<AccountValue, 'class'>, answers: readonly AvailabilityAssessment[]): boolean =>
  answerFor(account, answers, '')?.available ?? account.class === 'bank'

/**
 * The money on the accounts that can be taken at once and is not promised to goals or payments, in the snapshot's
 * currency: the emergency fund everywhere. An overdrawn bank account is taken off. `goals` is what is set aside for goals
 * on the same accounts. Null — an account that counts has no rate.
 */
export function moneyAtHand(accounts: readonly AccountValue[], answers: readonly AvailabilityAssessment[], month: string): { amount: number; goals: number } | null {
  let amount = 0, goals = 0
  for (const account of accounts) {
    const { value, valueBase } = account
    if (value < 0 ? account.class !== 'bank' : !countsAtHand(account, answers)) continue
    if (valueBase === null) return null
    if (value <= 0) { amount += valueBase; continue }
    const answer = answerFor(account, answers, month)
    const forGoals = Math.min(answer?.goals ?? 0, Math.max(0, value - (answer?.commitments ?? 0)))
    const free = Math.max(0, value - (answer?.goals ?? 0) - (answer?.commitments ?? 0))
    amount += valueBase * free / value
    goals += valueBase * forGoals / value
  }
  return { amount: round2(Math.max(0, amount)), goals: round2(Math.max(0, goals + Math.min(0, amount))) }
}

/** An answer is asked about again after this many months: a family changes its mind */
const ASK_AGAIN_MONTHS = 6

const setAsideOf = (a: AvailabilityAssessment): number => a.reserve + a.goals + a.commitments

/** The month from which an answer is asked about again; null — a bank account available with nothing set aside, as it would count without the answer */
export const askAgainFrom = (account: Pick<AccountValue, 'class'>, answer: AvailabilityAssessment): string | null =>
  account.class === 'bank' && answer.available && setAsideOf(answer) === 0 ? null : shiftMonth(answer.month, ASK_AGAIN_MONTHS)

/** The account's answer is old enough to ask again, and can be repeated as it is */
export function dueForAnswer(account: AccountValue, answers: readonly AvailabilityAssessment[], month: string): boolean {
  const answer = answerFor(account, answers, month)
  const from = answer && askAgainFrom(account, answer)
  return !!answer && !!from && from <= month && validAssessment({ ...answer, balance: account.value })
}

/**
 * The month's accounts with the answer in force for each, and what they hold in the snapshot's currency, split into the
 * cushion, the goals', the payments' and the free money. The totals wait (null) for an account nobody was asked about that is not a
 * bank one, for more set aside than there is, for a rate and for complete balances. What bank accounts are overdrawn by
 * comes off the free money, then off the cushion, the goals' and the payments' money. `counted` does not wait: the same sum over the
 * accounts already told and rated; null only while the balances themselves are not complete.
 */
export function aggregateAvailability(month: string | null, accounts: readonly AccountValue[], assessments: readonly AvailabilityAssessment[], complete: boolean) {
  let blocked = !complete || month === null || accounts.length === 0, unknown = blocked, overdrawn = 0
  const totals = { reserve: 0, goals: 0, commitments: 0, free: 0 }
  const rows = accounts.map(account => {
    const answer = month === null ? null : answerFor(account, assessments, month)
    const base = { month: month ?? '', name: account.name, member: account.member, currency: account.currency, available: true, reserve: 0, goals: 0, commitments: 0 }
    const assessment = answer ? { ...answer, balance: account.value } : account.class === 'bank' ? { ...base, balance: account.value } : undefined
    let status: 'confirmed' | 'unknown' | 'negative' | 'missingFx' | 'invalid' = 'confirmed'
    if (account.value < 0) {
      status = 'negative'
      if (account.class === 'bank') {
        if (account.valueBase === null) { blocked = true; unknown = true }
        else overdrawn -= account.valueBase
      }
    }
    else if (!assessment) { status = 'unknown'; blocked = true }
    else if (!validAssessment(assessment)) { status = 'invalid'; blocked = true }
    else if (account.valueBase === null) { status = 'missingFx'; blocked = true }
    else if (assessment.available) {
      const ratio = account.value === 0 ? 0 : account.valueBase / account.value
      totals.reserve += assessment.reserve * ratio
      totals.goals += assessment.goals * ratio
      totals.commitments += assessment.commitments * ratio
      totals.free += account.valueBase - setAsideOf(assessment) * ratio
    }
    return {
      account, assessment, status,
      /** The month from which the answer is asked about again; null — nothing to ask */
      askAgain: answer && askAgainFrom(account, answer),
      due: month !== null && dueForAnswer(account, assessments, month),
    }
  })
  let debt = overdrawn
  for (const key of ['free', 'reserve', 'goals', 'commitments'] as const) {
    const paid = Math.min(totals[key], debt)
    totals[key] -= paid
    debt -= paid
  }
  for (const key of ['reserve', 'goals', 'commitments', 'free'] as const) totals[key] = round2(totals[key])
  const available = round2(totals.reserve + totals.goals + totals.commitments + totals.free)
  return { available: blocked ? null : available, counted: unknown ? null : available, reserve: blocked ? null : totals.reserve, goals: blocked ? null : totals.goals,
    commitments: blocked ? null : totals.commitments, free: blocked ? null : totals.free, overdrawn: round2(overdrawn), incomplete: !complete, accounts: rows }
}

type Aggregate = ReturnType<typeof aggregateAvailability>
export type AvailabilityPartKey = 'unavailable' | 'reserve' | 'goals' | 'commitments' | 'free'
export type AccountParts = { reserve: number; goals: number; commitments: number; setAside: number; free: number }

/** An available account's earmarks and the rest, in its own currency; null — unassessed or not available at once. */
export function accountParts(account: AccountValue, assessment: AvailabilityAssessment | undefined): AccountParts | null {
  if (!assessment?.available) return null
  const setAside = round2(assessment.reserve + assessment.goals + assessment.commitments)
  return { reserve: assessment.reserve, goals: assessment.goals, commitments: assessment.commitments, setAside, free: round2(account.value - setAside) }
}

/**
 * Where the money on the accounts sits, in the snapshot's currency: the five parts in drawing order, each with the
 * accounts holding a non-zero share of it; `total` is their sum, an overdraft taken off. Null while the totals are blocked.
 */
export function availabilityParts(aggregate: Aggregate): { total: number; available: number; availableShare: number; parts: { key: AvailabilityPartKey; amount: number; share: number; accounts: AccountValue[] }[] } | null {
  if (aggregate.free === null || aggregate.available === null) return null
  const holders = (share: (parts: AccountParts) => number) => aggregate.accounts
    .filter(({ account, assessment, status }) => status === 'confirmed' && share(accountParts(account, assessment) ?? { reserve: 0, goals: 0, commitments: 0, setAside: 0, free: 0 }) > 0)
    .map(({ account }) => account)
  const unavailable = aggregate.accounts.filter(({ assessment, status }) => status === 'confirmed' && !assessment?.available).map(({ account }) => account)
  const unavailableAmount = round2(unavailable.reduce((sum, a) => sum + (a.valueBase ?? 0), 0))
  const total = round2(aggregate.available + unavailableAmount)
  const share = (amount: number) => total > 0 ? amount / total * 100 : 0
  const parts = [
    { key: 'unavailable' as const, amount: unavailableAmount, accounts: unavailable },
    { key: 'reserve' as const, amount: aggregate.reserve!, accounts: holders(p => p.reserve) },
    { key: 'goals' as const, amount: aggregate.goals!, accounts: holders(p => p.goals) },
    { key: 'commitments' as const, amount: aggregate.commitments!, accounts: holders(p => p.commitments) },
    { key: 'free' as const, amount: aggregate.free, accounts: holders(p => p.free) },
  ]
  return { total, available: aggregate.available, availableShare: share(aggregate.available), parts: parts.map(p => ({ ...p, share: share(p.amount) })) }
}

/** What the money at once may be called, beside the emergency fund */
export interface CushionView {
  /** The usual monthly expenses, the health list's own (`fundExpense`); null — unknown or zero: nothing is said in months */
  perMonth: number | null
  /** CUSHION_GOAL_MONTHS of them; null with `perMonth` */
  goal: number | null
  /** The emergency fund: the money at hand and its months, as on every page; null — unknown */
  atHand: number | null
  months: number | null
  /** The money at hand is under the goal: all of it is the cushion */
  short: boolean
  /** Something is set aside or not available at once: there are parts to draw */
  split: boolean
  /** The rest may be called free: enough for the cushion or, while expenses are unknown, what the family itself left after setting some aside */
  free: boolean
}

export function cushionView(drawn: NonNullable<ReturnType<typeof availabilityParts>>, year: SavingsSummary, atHand: { amount: number | null; months: number | null }): CushionView {
  const amount = (key: AvailabilityPartKey) => drawn.parts.find(p => p.key === key)!.amount
  const spending = fundExpense(year)
  const perMonth = spending !== null && spending > 0 ? spending : null
  const goal = perMonth === null ? null : round2(perMonth * CUSHION_GOAL_MONTHS)
  const short = goal !== null && atHand.amount !== null && atHand.amount < goal
  const setAside = drawn.available > amount('free')
  return {
    perMonth, goal, short, atHand: atHand.amount, months: atHand.months,
    split: setAside || amount('unavailable') > 0, free: goal === null ? setAside : !short,
  }
}

/** How many accounts there are to count (non-negative), how many are counted (told, with a rate), and those waiting for an answer, in list order. */
export function confirmationProgress(aggregate: Aggregate): { total: number; confirmed: number; waiting: AccountValue[] } {
  const accounts = aggregate.accounts.filter(({ status }) => status !== 'negative')
  const waiting = accounts.filter(({ status }) => status !== 'confirmed' && status !== 'missingFx').map(({ account }) => account)
  return { total: accounts.length, confirmed: accounts.filter(({ status }) => status === 'confirmed').length, waiting }
}

/** The accounts card's order: available at once first, then not available, then the rest (no answer, a negative balance); the given order within each group. */
export function cardOrder(aggregate: Aggregate): Aggregate {
  const rank = ({ account, assessment }: Aggregate['accounts'][number]) => account.value < 0 || !assessment ? 2 : assessment.available ? 0 : 1
  return { ...aggregate, accounts: aggregate.accounts.toSorted((a, b) => rank(a) - rank(b)) }
}
