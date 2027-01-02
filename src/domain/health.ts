import { emergencyMonths, savingsRate } from './cashflow'
import { round2, roundTo } from './fx'
import type { CapitalSnapshot, FinanceSnapshot, HealthKey, HealthReport, LoanBalance, MonthTotals, Zone } from './types'

export const HEALTH_KEYS: readonly HealthKey[] = [
  'savings_rate', 'emergency_months', 'fi_rate', 'debt_to_asset',
  'real_growth_yoy', 'avg_debt_rate', 'consumer_debt_months', 'debt_payment_ratio',
]

/** Passive-income progress is separate from current financial stability. */
export const isIndependenceMetric = (key: HealthKey): boolean => key === 'fi_rate'

// [a, b, c]: normal metrics — ≤a red, ≤b amber, ≤c green, above excellent;
// inverse metrics — ≥c red, ≥b amber, ≥a green, below excellent.
const ZONES: Record<HealthKey, { thresholds: [number, number, number]; inverse?: boolean }> = {
  emergency_months:       { thresholds: [1, 3, 6] },
  savings_rate:           { thresholds: [5, 15, 25] },
  fi_rate:                { thresholds: [3, 10, 25] },
  debt_to_asset:          { thresholds: [20, 40, 60], inverse: true },
  // 0 with a margin: growth written as 0% is level with prices, no loss yet
  real_growth_yoy:        { thresholds: [-0.05, 3, 7] },
  avg_debt_rate:          { thresholds: [10, 15, 20], inverse: true },
  consumer_debt_months:   { thresholds: [6, 12, 24], inverse: true },
  debt_payment_ratio:     { thresholds: [10, 30, 50], inverse: true },
}

/** A metric's zone thresholds — the norms are written from them. */
export function zoneThresholds(key: HealthKey): readonly [number, number, number] {
  return ZONES[key].thresholds
}

/** The emergency fund's goal, months of expenses: where its zone turns green; the one goal every page names */
export const CUSHION_GOAL_MONTHS = zoneThresholds('emergency_months')[1]
/** The payment share's norm, %: where the debt_payment_ratio zone stops being green (the "smaller" alternative stays under it; both advisor cards print it) */
export const DEBT_NORM_PCT = zoneThresholds('debt_payment_ratio')[1]

/** true — «less is better» (debts, rates). */
export function isInverse(key: HealthKey): boolean {
  return ZONES[key].inverse === true
}

/** The zone the report gives a value: no passive income yet is a stage, not a failure, so it has none until the first of it. */
const gradeOf = (key: HealthKey, value: number): Zone | null => (isIndependenceMetric(key) && value <= 0 ? null : zoneOf(key, value))

/** Growth that rounds to 0.0%: net worth stood level with prices */
export const levelWithPrices = (growth: number): boolean => Math.abs(growth) < 0.05

export function zoneOf(key: HealthKey, value: number): Zone {
  const { thresholds: [a, b, c], inverse } = ZONES[key]
  if (inverse) {
    if (value >= c) return 'red'
    if (value >= b) return 'amber'
    if (value >= a) return 'green'
    return 'excellent'
  }
  if (value <= a) return 'red'
  if (value <= b) return 'amber'
  if (value <= c) return 'green'
  return 'excellent'
}

/** @public Composite weights; they add up to 1. */
export const HEALTH_WEIGHTS: Record<HealthKey, number> = {
  emergency_months: 0.15, savings_rate: 0.20, fi_rate: 0.25, debt_to_asset: 0.05,
  real_growth_yoy: 0.10, avg_debt_rate: 0.10, consumer_debt_months: 0.05, debt_payment_ratio: 0.10,
}

/** Points per zone: red 0, excellent 100 (or the `top` step inside the zone). Zone borders are ZONES, via zoneOf. */
const SCORES: Record<HealthKey, { amber: number; green: number; top?: (v: number) => number }> = {
  emergency_months:       { amber: 30, green: 70 },
  savings_rate:           { amber: 40, green: 70, top: v => v < 40 ? 90 : 100 },
  fi_rate:                { amber: 30, green: 60, top: v => v < 50 ? 80 : 100 },
  debt_to_asset:          { amber: 30, green: 70 },
  real_growth_yoy:        { amber: 40, green: 70 },
  avg_debt_rate:          { amber: 30, green: 60, top: v => v > 5 ? 85 : 100 },
  consumer_debt_months:   { amber: 30, green: 60, top: v => v > 0 ? 80 : 100 },
  debt_payment_ratio:     { amber: 30, green: 70 },
}

/** 0–100 score of one metric; the same zone the card shows gives the same tier. */
function score(key: HealthKey, v: number): number {
  const zone = zoneOf(key, v)
  const s = SCORES[key]
  if (zone === 'red') return 0
  if (zone === 'amber') return s.amber
  if (zone === 'green') return s.green
  return s.top ? s.top(v) : 100
}

/** Scheduled payments of the snapshot month in the base currency; a loan without a rate is left out. */
export function loanPaymentsBase(loans: LoanBalance[]): number {
  return loans.reduce((s, l) => s + (l.paymentBase ?? 0), 0)
}

const isConsumer = (l: LoanBalance) => l.type !== 'mortgage'

/** Balance of consumer loans (every loan but a mortgage: a car loan too) in the base currency; a loan without a rate is left out. */
export function consumerDebtBase(loans: LoanBalance[]): number {
  return loans.filter(isConsumer).reduce((s, l) => s + (l.balanceBase ?? 0), 0)
}

/** The emergency fund in months of the year's average expenses (the report's `emergency_months`); null — unknown, or no balances yet */
export const emergencyFundMonths = (s: Pick<FinanceSnapshot, 'health'>): number | null => s.health?.metrics.emergency_months?.value ?? null

/**
 * How much money separates a red or amber metric from its green zone, in the snapshot's currency: a month for the savings
 * rate, in all for the emergency fund. Null: the metric is fine or unknown, or a sum does not say it (debts, rates).
 */
export function moneyToGreen(s: Pick<FinanceSnapshot, 'health' | 'moneyAtHand' | 'cashflow'>, key: HealthKey): number | null {
  const zone = s.health?.metrics[key]?.zone
  if (zone !== 'red' && zone !== 'amber') return null
  const goal = zoneThresholds(key)[1]
  const month = s.cashflow.closedMonth
  const gap = key === 'savings_rate' && month ? month.income * goal / 100 - month.net
    : key === 'emergency_months' && s.moneyAtHand !== null ? s.cashflow.avg12m.expensePerMonth * goal - s.moneyAtHand
      : null
  return gap !== null && gap >= 1 ? round2(gap) : null
}

export interface HealthInputs {
  capital: CapitalSnapshot
  month: MonthTotals | null      // the closed month
  /** The expenses the emergency fund is counted in months of: the year's average (`avg12m`); null — none */
  fundExpense: number | null
  /** The emergency fund's money (`moneyAtHand` of availability.ts); null — unknown */
  moneyAtHand: number | null
  /** The month's `capitalCoverage`: every balance with the loans, observed and converted */
  coverage: { capitalKnown: boolean }
  /** Net worth growth over the year beyond inflation, %, in the inflation currency; null — no inflation or no year-ago point */
  realGrowthYoy: number | null
}

export function computeHealth({ capital, month, fundExpense, moneyAtHand, coverage, realGrowthYoy }: HealthInputs): HealthReport {
  const income = month?.income ?? 0
  const expense = month?.expense ?? 0
  const passive = month?.passive ?? 0
  const debt = capital.loans.reduce((s, l) => s + (l.balanceBase ?? 0), 0)
  const consumer = consumerDebtBase(capital.loans)
  const weightedRate = capital.loans.reduce((s, l) => s + (l.balanceBase ?? 0) * l.rate, 0)
  // a loan or an account without a rate (or a missing balance) makes the figures built on it unknown, not better;
  // each figure checks only what it reads
  const known = (loans: LoanBalance[], pick: (l: LoanBalance) => number | null) => loans.every(l => pick(l) !== null)
  const ifKnown = (ok: boolean, v: number | null) => (ok ? v : null)

  const values: Record<HealthKey, number | null> = {
    savings_rate: savingsRate(income, expense),
    emergency_months: moneyAtHand === null || fundExpense === null ? null : emergencyMonths(moneyAtHand, fundExpense),
    fi_rate: expense > 0 ? (passive / expense) * 100 : null,
    debt_to_asset: coverage.capitalKnown && capital.assets > 0 ? (capital.liabilities / capital.assets) * 100 : null,
    real_growth_yoy: realGrowthYoy,
    // no debt is a zero rate
    avg_debt_rate: ifKnown(known(capital.loans, l => l.balanceBase), debt > 0 ? weightedRate / debt : 0),
    consumer_debt_months: ifKnown(known(capital.loans.filter(isConsumer), l => l.balanceBase), income > 0 ? consumer / income : null),
    debt_payment_ratio: ifKnown(known(capital.loans.filter(l => l.payment > 0), l => l.paymentBase), income > 0 ? (loanPaymentsBase(capital.loans) / income) * 100 : null),
  }

  let weighted = 0
  let weights = 0
  const metrics: HealthReport['metrics'] = {}
  for (const key of HEALTH_KEYS) {
    // the zone and the points come from the value the card shows: 1.004 months shows as 1, which is red
    const raw = values[key]
    const v = raw === null ? null : round2(raw)
    metrics[key] = v === null ? { value: null, zone: null } : { value: v, zone: gradeOf(key, v) }
    if (v !== null) {
      weighted += score(key, v) * HEALTH_WEIGHTS[key]
      weights += HEALTH_WEIGHTS[key]
    }
  }
  return {
    composite: weights > 0 ? roundTo(weighted / weights, 1) : null,
    metrics,
  }
}
