import { describe, expect, it } from 'vitest'
import { monthFlowExtras } from '../../src/domain/flowExtras'
import { round2 } from '../../src/domain/fx'
import type { CategorisedMonth } from '../../src/domain/spending'
import type { ScheduleRow } from '../../src/domain/loans'
import type { LoanRow } from '../../src/domain/loans'
import type { CashflowRowBase, FlowExtra, MonthChange } from '../../src/domain/types'
import { demoFamilyData } from '../helpers/demoFamily'

// the English demo family on 12.11.2026; its year runs October 2025 – September 2026
const { snapshot } = await demoFamilyData()
const YEAR = Array.from({ length: 12 }, (_, i) => `${i < 3 ? 2025 : 2026}-${String(((i + 9) % 12) + 1).padStart(2, '0')}`)
type Known = Exclude<FlowExtra, { noRate: true }>
const known = (e: FlowExtra | undefined): Known | null => (e && !('noRate' in e) ? e : null)
const inYear = () => snapshot.flowExtras.filter(e => e.member === null && YEAR.includes(e.month)).map(e => known(e)!)
const total = (pick: (e: Exclude<FlowExtra, { noRate: true }>) => number) => round2(inYear().reduce((n, e) => n + pick(e), 0))
const ofFamily = (month: string) => known(snapshot.flowExtras.find(e => e.member === null && e.month === month))!

describe('the flow extras of each person', () => {
  it('add up to the family’s loans, deposits and split spending of accounts', () => {
    for (const month of YEAR) {
      const people = snapshot.flowExtras.filter(e => e.member !== null && e.month === month).map(e => known(e)!)
      const family = ofFamily(month)
      for (const key of ['payments', 'principal', 'invested'] as const) expect(round2(people.reduce((n, e) => n + e[key], 0)), `${month} ${key}`).toBe(family[key])
      for (const key of ['mandatory', 'optional'] as const) expect(round2(people.reduce((n, e) => n + e[key], 0)), `${month} ${key}`).toBeLessThanOrEqual(family[key])
    }
  })
})

describe('the flow extras of the demo year', () => {
  it('cover every month of the year with known rates', () => {
    expect(inYear().map(e => e.month)).toEqual(YEAR)
  })

  it('payments 36,777.36, principal 11,084.22, interest 25,693.14, invested 4,200.00', () => {
    expect(total(e => e.payments)).toBe(36777.36)
    expect(total(e => e.principal)).toBe(11084.22)
    expect(total(e => e.payments - e.principal)).toBe(25693.14)
    expect(total(e => e.invested)).toBe(4200)
  })

  it('principal is rounded per loan and month as What changed our net worth rounds it', () => {
    for (const change of snapshot.capitalChange ?? []) {
      if (!YEAR.includes(change.month) || !('items' in change)) continue
      const paid = (change as MonthChange).items.debtPaid ?? []
      expect(ofFamily(change.month).principal, change.month).toBe(round2(paid.reduce((n, p) => n + p.amount, 0)))
    }
  })

  it('February 2026 has principal 929 and no trace of the 7,500 early repayment', () => {
    expect(ofFamily('2026-02').principal).toBe(929)
  })
})

// a small hand-built month: one USD loan with a schedule, one EUR loan without, an EUR investment deposit
const loan = (name: string, currency: string, issue = '2024-01-01'): LoanRow =>
  ({ name, currency, issue_date: issue, principal: 10000, member: 'Robin' }) as LoanRow
const sched = (date: string, principalPart: number): ScheduleRow => ({ date, principalPart }) as ScheduleRow
const pay = (month: string, name: string, expenseBase: number | null): CashflowRowBase =>
  ({ month, bank: name, member: 'Robin', currency: 'USD', loan: true, active: 0, passive: 0, expense: expenseBase ?? 0, activeBase: 0, passiveBase: 0, expenseBase })
// rates are units of a currency per US dollar
const rates = (eur: number | null) => (): Record<string, number> => (eur === null ? { USD: 1 } : { USD: 1, EUR: eur })
const base = { spending: [], schedules: new Map([['Home', [sched('2026-05-15', 300.004), sched('2026-05-20', 0.003), sched('2026-06-15', 301)]], ['Car', [sched('2026-05-10', 900)]]]), loans: [loan('Home', 'USD'), loan('Car', 'EUR', '2026-05-03'), loan('Old', 'USD')], transfers: [], base: 'USD' }

describe('monthFlowExtras', () => {
  it('rounds a loan’s principal once per month', () => {
    const [may] = monthFlowExtras({ ...base, months: ['2026-05'], cashflow: [pay('2026-05', 'Home', 1000)], rateAt: rates(1.1) })
    expect(may).toEqual({ month: '2026-05', member: null, payments: 1000, principal: 300.01, invested: 0, mandatory: 0, optional: 0, newLoans: ['Car'] })
  })

  it('principal never exceeds the recorded payment, interest never negative', () => {
    const [may] = monthFlowExtras({ ...base, months: ['2026-05'], cashflow: [pay('2026-05', 'Car', 500)], rateAt: rates(1.1) })
    expect(known(may)).toMatchObject({ payments: 500, principal: 500 })
  })

  it('a month without loan rows has no loans; a payment without its schedule row in the month stays out (it lands in Not split)', () => {
    const [jun, jul] = monthFlowExtras({ ...base, months: ['2026-06', '2026-07'], cashflow: [pay('2026-07', 'Old', 120), pay('2026-07', 'Home', 300)], rateAt: rates(1.1) })
    expect(known(jun)!.payments).toBe(0)
    // Old has no schedule at all; Home's schedule has no row in July (paid late, or after its end)
    expect(known(jul)!.payments).toBe(0)
  })

  it('deposits into investment accounts count, withdrawals subtract', () => {
    const transfers = [
      { date: '2026-06-03', name: 'Broker', member: 'Robin', amount: 1000, currency: 'EUR' },
      { date: '2026-06-20', name: 'Broker', member: 'Robin', amount: -250, currency: 'EUR' },
    ]
    const [jun] = monthFlowExtras({ ...base, transfers, months: ['2026-06'], cashflow: [], rateAt: rates(1.1) })
    expect(known(jun)!.invested).toBe(681.82) // 750 EUR at 1.1 EUR a dollar
  })

  it('a missing rate makes the month noRate', () => {
    const noEur = monthFlowExtras({ ...base, months: ['2026-05'], cashflow: [pay('2026-05', 'Car', 500)], rateAt: rates(null) })
    expect(noEur).toEqual([{ month: '2026-05', member: null, noRate: true }])
    const unknownPayment = monthFlowExtras({ ...base, months: ['2026-05'], cashflow: [pay('2026-05', 'Home', null)], rateAt: rates(1.1) })
    expect(unknownPayment).toEqual([{ month: '2026-05', member: null, noRate: true }])
    const transfers = [{ date: '2026-06-03', name: 'Broker', member: 'Robin', amount: 1000, currency: 'EUR' }]
    expect(monthFlowExtras({ ...base, transfers, months: ['2026-06'], cashflow: [], rateAt: rates(null) })).toEqual([{ month: '2026-06', member: null, noRate: true }])
  })
})

describe('monthFlowExtras: loans paid in one line', () => {
  const row = (scheduledPayment: number, principalPart: number, date = '2026-05-15') => ({ date, scheduledPayment, principalPart }) as ScheduleRow
  const home = loan('Home', 'USD'), car = loan('Car', 'USD')
  const schedules = new Map([['Home', [row(100, 30)]], ['Car', [row(50, 20)]], ['Late', [row(70, 60, '2026-06-01')]]])
  const may = (cashflow: CashflowRowBase[], loans = [home, car], over = {}) =>
    monthFlowExtras({ ...base, schedules, loans, months: ['2026-05'], cashflow, rateAt: rates(null), ...over })[0]

  it('one line for both, to a rounded sum, repays both', () => {
    expect(may([pay('2026-05', 'Home', 150)])).toMatchObject({ payments: 150, principal: 50 })
    expect(may([pay('2026-05', 'Home', 149.8)])).toMatchObject({ payments: 149.8, principal: 50 })
    expect(may([pay('2026-05', 'Home', 100), pay('2026-05', 'Car', 50)])).toMatchObject({ payments: 150, principal: 50 })
  })

  it('a missed loan stays missed, also when the other one is overpaid or a third is paid out of its schedule', () => {
    expect(may([pay('2026-05', 'Home', 100)])).toMatchObject({ principal: 30 })
    expect(may([pay('2026-05', 'Home', 200)])).toMatchObject({ principal: 30 })
    expect(may([pay('2026-05', 'Home', 100), pay('2026-05', 'Late', 50)], [home, car, loan('Late', 'USD')])).toMatchObject({ payments: 100, principal: 30 })
  })

  it('a small missed loan is not hidden by the tolerance, nor a small one paid in part', () => {
    const small = { schedules: new Map([['Home', [row(58313.07, 21000)]], ['Car', [row(500, 480)]]]) }
    expect(may([pay('2026-05', 'Home', 58313.07)], undefined, small)).toMatchObject({ principal: 21000 })
    expect(may([pay('2026-05', 'Home', 58313.07), pay('2026-05', 'Car', 0)], undefined, small)).toMatchObject({ principal: 21000 })
    expect(may([pay('2026-05', 'Home', 58313.07), pay('2026-05', 'Car', 100)], undefined, small)).toMatchObject({ principal: 21100 })
    expect(may([pay('2026-05', 'Home', 58800)], undefined, small)).toMatchObject({ principal: 21480 })
  })

  it('a loan closed before the month is not in the sum, whatever its schedule still says', () => {
    const refinanced = { ...car, status: 'closed', closed_date: '2026-04-20' } as LoanRow
    expect(may([pay('2026-05', 'Home', 150)], [home, refinanced])).toMatchObject({ principal: 30 })
    const third = loan('Third', 'USD')
    const more = new Map([...schedules, ['Third', [row(50, 25)]]])
    expect(may([pay('2026-05', 'Home', 150)], [home, refinanced, third], { schedules: more })).toMatchObject({ principal: 55 })
  })

  it('a loan in a currency without a rate leaves the others by their own lines', () => {
    expect(may([pay('2026-05', 'Home', 150)], [home, loan('Car', 'EUR')])).toMatchObject({ payments: 150, principal: 30 })
  })
})

describe('monthFlowExtras: the spending groups', () => {
  const spent = (amounts: number[]): CategorisedMonth[] => [{
    month: '2026-05', totalBase: 1000, allocatedBase: 0, unallocatedBase: 0, coveragePct: 0,
    categories: amounts.map((amountBase, i) => ({ categoryId: i, name: `C${i}`, kind: i === 0 ? 'mandatory' : 'optional', flow: 'expense', oneOff: false, amountBase })),
  }]
  const may = (amounts: number[]) => known(monthFlowExtras({ ...base, months: ['2026-05'], cashflow: [{ ...pay('2026-05', 'Bank', 1000), loan: undefined }], spending: spent(amounts), rateAt: rates(1.1) })[0])!

  it('adds up the mandatory and the optional categories', () => {
    expect(may([600, 100, 50])).toMatchObject({ mandatory: 600, optional: 150 })
  })

  it('forgives half a cent of rounding a line, and no more', () => {
    expect(may(Array.from({ length: 10 }, () => 100.005)).linesExceed).toBeUndefined()
    expect(may(Array.from({ length: 10 }, () => 100.03)).linesExceed).toBe(true)
  })

  it('a loan with a category line of its own is not counted twice', () => {
    const loanLine: CategorisedMonth[] = [{ ...spent([])[0]!, categories: [{ categoryId: 1, name: 'Loan', kind: 'loan_payment', flow: 'expense', oneOff: false, amountBase: 400 }] }]
    const [m] = monthFlowExtras({ ...base, months: ['2026-05'], cashflow: [pay('2026-05', 'Home', 400)], spending: loanLine, rateAt: rates(1.1) })
    expect(known(m)!.linesExceed).toBeUndefined()
  })
})

describe('monthFlowExtras and capitalChange agree on a foreign loan', () => {
  it('the native principal is rounded to cents before the rate, as capitalChange rounds it', () => {
    // 100.002 + 100.002 EUR = 200.004, rounded 200.00, at 2 USD a euro: 400.00 (the unrounded sum would give 400.01)
    const schedules = new Map([['Flat', [sched('2026-05-10', 100.002), sched('2026-05-20', 100.002)]]])
    const [may] = monthFlowExtras({ ...base, schedules, loans: [loan('Flat', 'EUR')], months: ['2026-05'], cashflow: [pay('2026-05', 'Flat', 1000)], rateAt: rates(0.5) })
    expect(known(may)).toMatchObject({ payments: 1000, principal: 400 })
  })
})

describe('monthFlowExtras at the flows’ rate', () => {
  // the euro moves during May: 1 EUR = 1 USD on the 1st (the flows' date), 0.80 USD at the month's end
  const moving = (date: string): Record<string, number> => (date.endsWith('-01') ? { USD: 1, EUR: 1 } : { USD: 1, EUR: 1.25 })

  it('a foreign loan’s principal is converted at its payment’s rate: a rate move is not interest', () => {
    const schedules = new Map([['Flat', [sched('2026-05-15', 100)]]])
    const [may] = monthFlowExtras({ ...base, schedules, loans: [loan('Flat', 'EUR')], months: ['2026-05'], cashflow: [pay('2026-05', 'Flat', 100)], rateAt: moving })
    expect(known(may)).toMatchObject({ payments: 100, principal: 100 })
  })

  it('a deposit into a foreign investment account is converted at the flows’ rate too', () => {
    const transfers = [{ date: '2026-05-20', name: 'Broker', member: 'Robin', amount: 1000, currency: 'EUR' }]
    const [may] = monthFlowExtras({ ...base, transfers, months: ['2026-05'], cashflow: [], rateAt: moving })
    expect(known(may)!.invested).toBe(1000)
  })
})
