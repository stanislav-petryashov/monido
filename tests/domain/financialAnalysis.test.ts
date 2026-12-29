import { emergencyFundMonths } from '../../src/domain/health'
import { forecastCash, monthFlow, monthsLasting } from '../../src/domain/financialAnalysis'
import { periodChange } from '../../src/domain/capitalStory'
import { makeSnapshot } from '../helpers/snapshot'
import type { CategorisedMonth } from '../../src/domain/spending'

const categoryMonth = (month: string, amount: number): CategorisedMonth => ({
  month, categories: [{ categoryId: 1, name: 'Food', kind: 'optional', flow: 'expense', oneOff: false, amountBase: amount }],
  allocatedBase: amount, totalBase: amount, unallocatedBase: 0, coveragePct: 100,
})


const input = { month: '2031-06', horizon: 6 as const, starting: 1000, income: 500, expense: 400, reserve: 800, incomeLossPct: 100, lossMonths: 2, expenseIncreasePct: 0, purchase: 0, purchaseMonth: 1, goalContribution: 0 }
it('compares temporary income loss with baseline and recovers afterwards', () => {
  const result = forecastCash(input)!
  expect(result.points.map(p => p.stress)).toEqual([1000, 600, 200, 300, 400, 500, 600])
  expect(result.points.at(-1)?.baseline).toBe(1600)
  expect(result.belowReserve).toBe('2031-07')
  expect(result.negative).toBeNull()
  expect(result.minimum).toBe(200)
})

it('deducts purchase once, distinguishes exhausted reserve from negative cash and rejects invalid inputs', () => {
  const result = forecastCash({ ...input, incomeLossPct: 0, purchase: 1500, purchaseMonth: 2 })!
  expect(result.points.map(p => p.stress)).toEqual([1000, 1100, -300, -200, -100, 0, 100])
  expect(result.negative).toBe('2031-08')
  expect(forecastCash({ ...input, expense: NaN })).toBeNull()
  expect(forecastCash({ ...input, incomeLossPct: 101 })).toBeNull()
})

describe('monthsLasting', () => {
  const months = ['2031-04', '2031-05', '2031-06']
  /** 7500 at hand; each month 2000 of income (a 600 bonus more in June) and 1500 of expenses */
  const family = (over: Partial<ReturnType<typeof makeSnapshot>> = {}) => {
    const s = makeSnapshot({ moneyAtHand: 7500, ...over })
    s.cashflow.rows = months.map(month => ({ month, bank: 'Bank', member: '', currency: 'USD', active: 0, passive: 0, expense: 1500, activeBase: month === '2031-06' ? 2600 : 2000, passiveBase: 0, expenseBase: 1500 }))
    s.cashflow.avg12m = { months: 3, incomePerMonth: 2200, expensePerMonth: 1500, passivePerMonth: 0, netPerMonth: 700, ratePct: 31.82 }
    s.income.months = [{ ...categoryMonth('2031-06', 600), categories: [{ categoryId: 2, name: 'Bonus', kind: 'optional', flow: 'active', oneOff: true, amountBase: 600 }] }]
    s.health!.metrics.emergency_months = { value: 5, zone: 'green' }
    return s
  }
  it('without income is the emergency fund, with half of the usual income longer; a one-off bonus is not usual', () => {
    const s = family()
    expect(monthsLasting(s, 0)).toEqual({ months: 5, covers: false, money: 7500, expense: 1500, income: 2000 })
    expect(monthsLasting(s, 0)!.months).toBe(emergencyFundMonths(s))
    expect(monthsLasting(s, 0.5)!.months).toBe(15)
    // nor does a bonus of a month the averages leave out change it
    s.income.months.push({ ...s.income.months[0], month: '2030-01' })
    expect(monthsLasting(s, 0.5)!.income).toBe(2000)
    // rounded as the health card rounds it
    expect(monthsLasting(family({ moneyAtHand: 2917.65 }), 0)!.months).toBe(1.95)
  })
  it('never runs out when half the income covers the expenses', () => {
    const s = family()
    s.cashflow.avg12m = { ...s.cashflow.avg12m, incomePerMonth: 3200 }
    expect(monthsLasting(s, 0.5)).toMatchObject({ months: null, covers: true, income: 3000 })
  })
  it('is zero months with nothing at hand, and unknown without the money or the expenses', () => {
    expect(monthsLasting(family({ moneyAtHand: 0 }), 0)!.months).toBe(0)
    expect(monthsLasting(family({ moneyAtHand: null }), 0)).toBeNull()
    const s = family()
    s.cashflow.avg12m = { ...s.cashflow.avg12m, months: 0, expensePerMonth: 0 }
    expect(monthsLasting(s, 0)).toBeNull()
  })
})

it('gives the flow of a month only when all its flows are known and the month is complete', () => {
  const s = makeSnapshot()
  const row = { month: '2031-06', bank: 'Bank', member: '', currency: 'USD', active: 500, passive: 20, expense: 300, activeBase: 500, passiveBase: 20, expenseBase: 300 }
  s.cashflow.rows = [row, { ...row, bank: 'Cash', activeBase: 100, passiveBase: 0, expenseBase: 50 }]
  s.analysisMonths = [{ month: '2031-06', capital: true, cashflow: true }]
  expect(monthFlow(s, '2031-06')).toEqual({ income: 620, expense: 350 })
  expect(monthFlow(s, '2031-05')).toBeNull()
  s.analysisMonths = [{ month: '2031-06', capital: true, cashflow: false }]
  expect(monthFlow(s, '2031-06')).toBeNull()
  s.analysisMonths = [{ month: '2031-06', capital: true, cashflow: true }]
  s.cashflow.rows[1].expenseBase = null
  expect(monthFlow(s, '2031-06')).toBeNull()
})

it('a gap outside the bridge\'s months (a goal in a currency without a rate) does not hide it', async () => {
  const { buildSnapshot } = await import('../../src/domain/snapshot')
  const months = ['2031-06', '2031-07', '2031-08']
  const rows = {
    assets: months.map((m, i) => ({ date: new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).toISOString().slice(0, 10), class: 'bank', name: 'A', value: 10000 + 1000 * i, currency: 'USD', member: 'Robin' })),
    cashflow: months.map(m => ({ date: `${m}-01`, bank: 'A', member: 'Robin', active_income: 3000, passive_income: 0, expense: 2000, currency: 'USD' })),
    loanPayments: [], spendingCategories: [], categorySpending: [], flowLines: [], members: [], realEstate: [], loans: [], earlyPayments: [], accountTransfers: [], availability: [], closures: [],
    parameters: {}, closedMonths: months.map(month => ({ month, source: 'wizard' as const })), trackFlows: true, currencies: ['USD', 'KZT'], inflationCurrency: null,
  }
  const bridge = (goals: unknown[]) => periodChange(buildSnapshot({ rows: { ...rows, goals } as never, rateAt: () => ({}), baseCurrency: 'USD', familyCurrency: 'USD', today: new Date('2031-09-10T00:00:00Z') }).capitalChange, ['2031-07', '2031-08'])
  const plain = bridge([])
  expect(plain).toMatchObject({ start: 10000, end: 12000, rows: { saved: 2000, unexplained: 0 } })
  expect(bridge([{ id: 'g', name: 'Flat', target: 5e7, current: 0, target_date: '2035-01-31', emoji: null, currency: 'KZT' }])).toEqual(plain)
})
