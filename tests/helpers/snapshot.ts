import type { FinanceSnapshot, GrowthBeyondSavings, ReturnMonth } from '../../src/domain/types'
import { shiftMonth } from '../../src/domain/dates'
import { round2 } from '../../src/domain/fx'
import { DEMO_FAMILIES } from '../../src/demo/family'

/** A joint owner beside the family's two members, as a family may record one. */
export const SHARED = 'Shared'

/** The fixture's monthly rate beyond savings: 0.5 % a month, ≈ 6.17 % a year */
export const FIXTURE_MONTHLY_RATE = 0.005

/**
 * Growth beyond savings for the fixture: 14 months considered, May and June 2030 left out without cash flow,
 * twelve used months from July 2030 to June 2031 saving 900 a month at 0.5 % a month.
 */
export function makeGrowthBeyondSavings(over: Partial<GrowthBeyondSavings> = {}): GrowthBeyondSavings {
  const months: ReturnMonth[] = []
  let nw = 120000
  for (let i = 0; i < 12; i++) {
    const saving = 900
    const end = round2(nw + saving + FIXTURE_MONTHLY_RATE * (nw + saving / 2))
    months.push({ month: shiftMonth('2030-07', i), startNetWorth: nw, endNetWorth: end, saving, monthlyRate: FIXTURE_MONTHLY_RATE })
    nw = end
  }
  return {
    annualRate: Math.pow(1 + FIXTURE_MONTHLY_RATE, 12) - 1, months,
    monthsSkipped: [{ month: '2030-05', reason: 'no_cashflow' }, { month: '2030-06', reason: 'no_cashflow' }],
    monthsConsidered: 14, minMonths: 6,
    startNetWorth: months[0].startNetWorth, endNetWorth: months[11].endNetWorth, savingsTotal: 10800,
    growthAmount: round2(months.reduce((a, m) => a + m.endNetWorth - m.startNetWorth - m.saving, 0)),
    ...over,
  }
}

/** A full snapshot with plausible numbers (amounts in USD) and family member names — to check they do not leak. */
export function makeSnapshot(over: Partial<FinanceSnapshot> = {}): FinanceSnapshot {
  const [robin, noa] = DEMO_FAMILIES['en-US'].members
  const s: Omit<FinanceSnapshot, 'capitalCoverage' | 'analysisMonths'> = {
    generatedAt: '2031-07-03T09:00:00Z',
    baseCurrency: 'USD',
    expectedReturn: 0.08,
    familyCurrency: 'USD',
    currencies: ['EUR', 'RUB', 'USD'],
    severalCurrencies: true,
    members: [...DEMO_FAMILIES['en-US'].members],
    asOf: { capitalDate: '2031-06-30', closedMonth: '2031-06', openMonths: [], today: '2031-07-03' },
    openLoans: [
      { name: 'City apartment mortgage', member: robin, currency: 'RUB', next: { date: '2031-07-15', payment: 41000, paymentBase: 538 }, ends: '2040-05-15' },
      { name: 'Car loan', member: noa, currency: 'EUR', next: { date: '2031-07-20', payment: 310, paymentBase: 364 }, ends: '2032-03-20' },
    ],
    rates: null,
    capitalRate: null,
    previousCapital: null,
    accountLifecycle: [],
    capital: {
      date: '2031-06-30',
      assets: 184508, liabilities: 47835, netWorth: 136673, liquid: 19268,
      byClass: [
        { class: 'bank', valueBase: 19268 },
        { class: 'broker', valueBase: 31240 },
        { class: 'real_estate', valueBase: 134000 },
      ],
      accounts: [
        { name: 'Lumiora Bank', member: robin, class: 'bank', currency: 'RUB', value: 1200000, valueBase: 15748 },
        { name: 'Brisaluna Bank', member: noa, class: 'bank', currency: 'EUR', value: 3000, valueBase: 3520 },
      ],
      realEstate: [{ name: 'City apartment', member: '', currency: 'USD', value: 134000, valueBase: 134000 }],
      loans: [
        { name: 'City apartment mortgage', member: robin, type: 'mortgage', currency: 'RUB', rate: 10.4, balance: 3350000, balanceBase: 43963 },
        { name: 'Car loan', member: noa, type: 'consumer', currency: 'EUR', rate: 11.2, balance: 3300, balanceBase: 3872 },
      ],
      securedLoans: [],
      monthDelta: -820, yoyDelta: 9173,
    },
    history: [
      { date: '2030-06-30', assets: 170000, liabilities: 42500, netWorth: 127500 },
      { date: '2031-06-30', assets: 184508, liabilities: 47835, netWorth: 136673 },
    ],
    growthBeyondSavings: makeGrowthBeyondSavings(),
    cashflow: {
      closedMonth: { month: '2031-06', income: 6730, active: 6320, passive: 410, expense: 10480, net: -3750 },
      rows: [],
      avg3m: { months: 3, incomePerMonth: 6530, expensePerMonth: 10010, passivePerMonth: 355, netPerMonth: -3480, ratePct: -52.4 },
      avg12m: { months: 12, incomePerMonth: 6220, expensePerMonth: 10120, passivePerMonth: 128, netPerMonth: -3900, ratePct: -61 },
      loansInExpenses: [{ member: robin, perMonth: 538 }, { member: noa, perMonth: 364 }],
      savingsRatePct: -55.72,
    },
    spending: { months: [], mandatory: null },
    income: { months: [] },
    health: {
      composite: 40.5,
      metrics: {
        savings_rate: { value: -55.72, zone: 'red' },
        emergency_months: { value: 1.84, zone: 'amber' },
        fi_rate: { value: 3.91, zone: 'amber' },
        debt_to_asset: { value: 25.93, zone: 'green' },
        real_growth_yoy: { value: 4.09, zone: 'green' },
        avg_debt_rate: { value: 10.47, zone: 'green' },
        consumer_debt_months: { value: 0.58, zone: 'excellent' },
        debt_payment_ratio: { value: 13.4, zone: 'green' },
      },
    },
    goals: {
      items: [],
      plan: { allocations: [], totalRequiredBase: 7240, monthlySavingsBase: 0, surplusBase: -7240 },
      fire: {
        goalId: 'fire', targetBase: 910000, currentBase: 372000, progressPct: 40.9,
        reached: false, forecastMonth: '2043-07', atDeadlineBase: 640000,
        coastFire: { reached: false, gapBase: 301200 },
        actualCagr: 0.0719, requiredCagr: 0.118,
      },
    },
    parameters: { inflation_rate: 3.1 },
    // inflation in the snapshot's own currency: its net worths are the capital's now and a year ago
    inflation: { ratePct: 3.1, currency: 'USD', year: null, netWorthNow: 136673, netWorthYearAgo: 127500 },
    trackFlows: true,
    warnings: [{ code: 'fx_fallback', ref: 'RUB 2031-07-01', params: { currency: 'RUB', date: '2031-07-01', used: '2031-06-30' } }],
    moneyAtHand: null, goalMoney: 0, answersDue: false,
    capitalBack: {}, balanceHistory: [], capitalChange: [], flowExtras: [], memberCategories: [], fundHistory: [], milestones: [], markCrossings: [],
    ...over,
  }
  // buildSnapshot says these of every closed month; here each month of the history or with flows is complete
  const months = [...new Set([...s.history.map(h => h.date.slice(0, 7)), ...s.cashflow.rows.map(r => r.month)])].sort()
  return {
    capitalCoverage: s.history.map(h => ({ month: h.date.slice(0, 7), assetsKnown: true, liquidKnown: true, capitalKnown: true, missingAccounts: [] })),
    analysisMonths: months.map(month => ({ month, capital: true, cashflow: true })),
    ...s,
    // without answers about the accounts the bank ones are the money at hand
    moneyAtHand: over.moneyAtHand === undefined ? s.capital?.liquid ?? null : over.moneyAtHand,
  }
}

/** The snapshot of an empty database: nothing is computed. */
export function emptySnapshot(): FinanceSnapshot {
  const empty = { months: 0, incomePerMonth: 0, expensePerMonth: 0, passivePerMonth: 0, netPerMonth: 0, ratePct: null }
  return makeSnapshot({
    asOf: { capitalDate: null, closedMonth: null, openMonths: [], today: '2031-07-03' },
    rates: null,
    capitalRate: null,
    capital: null,
    openLoans: [],
    history: [],
    growthBeyondSavings: null,
    cashflow: { closedMonth: null, rows: [], avg3m: empty, avg12m: empty, loansInExpenses: [], savingsRatePct: null },
    spending: { months: [], mandatory: null },
    income: { months: [] },
    health: null,
    goals: { items: [], plan: { allocations: [], totalRequiredBase: 0, monthlySavingsBase: 0, surplusBase: 0 }, fire: null },
    parameters: {},
    inflation: null,
    warnings: [],
  })
}

/** makeSnapshot with the closed month's one account row behind its totals: what the Income and expenses page reads */
export function flowsSnapshot(over: Partial<FinanceSnapshot> = {}): FinanceSnapshot {
  const base = makeSnapshot(over)
  const rows = base.cashflow.rows.length ? base.cashflow.rows
    : [{ month: '2031-06', bank: 'Lumiora Bank', member: base.members[0], currency: 'USD', active: 6320, passive: 410, expense: 10480, activeBase: 6320, passiveBase: 410, expenseBase: 10480 }]
  return { ...base, cashflow: { ...base.cashflow, rows } }
}
