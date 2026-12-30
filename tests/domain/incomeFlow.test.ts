import { describe, expect, it } from 'vitest'
import { flowMonths, flowsOf, periodFlows, periodMonths } from '../../src/domain/cashflowPeriod'
import { incomeFlow, type IncomeFlow } from '../../src/domain/incomeFlow'
import type { CategorisedMonth } from '../../src/domain/spending'
import type { CashflowRowBase, FlowExtra } from '../../src/domain/types'
import { demoFamilyData } from '../helpers/demoFamily'

type Extra = Exclude<FlowExtra, { noRate: true }>
/** One month: the income, the account's expenses, the loan payment on top of them, and the month's extra */
interface Month { month: string; income: number; expense: number; extra?: Partial<Extra> }

const extraOf = (m: Month): Extra => ({ month: m.month, member: null, payments: 0, principal: 0, invested: 0, mandatory: 0, optional: 0, newLoans: [], ...m.extra })
const rowsOf = (months: Month[]) => months.flatMap((m): CashflowRowBase[] => {
  const row = { month: m.month, member: 'Robin', currency: 'USD', passive: 0, passiveBase: 0 }, payments = m.extra?.payments ?? 0
  return [
    { ...row, bank: 'Lumiora', active: m.income, activeBase: m.income, expense: m.expense, expenseBase: m.expense },
    ...(payments ? [{ ...row, bank: 'Car', active: 0, activeBase: 0, expense: payments, expenseBase: payments, loan: true as const }] : []),
  ]
})
/** A month's income by category; what they leave of `total` has none */
const earned = (month: string, total: number, ...amounts: (number | null)[]): CategorisedMonth => ({
  month, totalBase: total, allocatedBase: amounts.reduce<number>((n, a) => n + (a ?? 0), 0), unallocatedBase: null, coveragePct: null,
  categories: amounts.map((amountBase, i) => ({ categoryId: i + 1, name: `C${i + 1}`, kind: 'optional', flow: 'active', oneOff: false, amountBase })),
})
const run = (months: Month[], income: CategorisedMonth[] = []) =>
  incomeFlow(periodFlows(rowsOf(months), months.map(m => m.month)), income, months.map(m => m.month), months.map(extraOf))
const ok = (f: IncomeFlow) => {
  if ('problem' in f) throw new Error(`a problem: ${f.problem}`)
  return f
}
const brief = (parts: { key: string; amount: number; name?: string }[]) => Object.fromEntries(parts.map(p => [p.name || p.key, p.amount]))
const total = (parts: { amount: number }[]) => parts.reduce((n, p) => n + p.amount, 0)
/** Both sides of the picture are the middle, but for the parts under half a unit left out */
const balanced = (f: ReturnType<typeof ok>) => {
  expect(Math.abs(total(f.sources) - f.total)).toBeLessThan(1)
  expect(Math.abs(total(f.uses) - f.total)).toBeLessThan(1)
}

// January and February: 10,200 earned, 7,500 spent of which 2,000 loan payments (602 principal)
const JAN: Month = { month: '2026-01', income: 5000, expense: 3000, extra: { payments: 1000, principal: 300, invested: 500, mandatory: 2000, optional: 450 } }
const FEB: Month = { month: '2026-02', income: 5200, expense: 2500, extra: { payments: 1000, principal: 302, mandatory: 1900, optional: 300 } }

describe('incomeFlow', () => {
  it('divides the income by category on one side and by what became of it on the other', () => {
    const f = ok(run([JAN, FEB], [earned('2026-01', 5000, 500, 4400), earned('2026-02', 5200, 600, 4500)]))
    expect(brief(f.sources)).toEqual({ C2: 8900, C1: 1100, notSplit: 200 })
    expect(f.sources.map(s => s.name)).toEqual(['C2', 'C1', ''])
    expect(brief(f.uses)).toEqual({ saved: 2700, loans: 2000, mandatory: 3900, optional: 750, notSplit: 850 })
    expect(f).toMatchObject({ net: 2700, total: 10200, paidDown: 602, interest: 1398, invested: 500 })
    expect(f.uses[0]!.share).toBe(26.5)
    expect(f.uses[1]!.share).toBeCloseTo(19.61, 2)
    balanced(f)
  })

  it('overspent: the difference is taken from savings, and there are no shares of the income', () => {
    const f = ok(run([{ ...JAN, expense: 9000 }], [earned('2026-01', 5000, 5000)]))
    expect(f).toMatchObject({ net: -5000, total: 10000 })
    expect(brief(f.sources)).toEqual({ savings: 5000, C1: 5000 })
    expect(f.sources[0]!.key).toBe('savings')
    expect(brief(f.uses)).toEqual({ loans: 1000, mandatory: 2000, optional: 450, notSplit: 6550 })
    expect(f.uses.every(u => u.share === null)).toBe(true)
    balanced(f)
  })

  it('no loans, no categories, no income', () => {
    expect(brief(ok(run([{ month: '2026-03', income: 1000, expense: 400 }])).uses)).toEqual({ saved: 600, notSplit: 400 })
    expect(brief(ok(run([{ month: '2026-03', income: 1000, expense: 400 }])).sources)).toEqual({ notSplit: 1000 })
    expect(ok(run([{ month: '2026-03', income: 0, expense: 400 }])).sources).toEqual([{ key: 'savings', name: '', amount: 400 }])
    expect(ok(run([{ month: '2026-03', income: 0, expense: 0 }])).uses).toEqual([])
  })

  it('a part under half a unit is not shown; the lines of the month may pass its income by their own rounding', () => {
    const f = ok(run([{ month: '2026-06', income: 100, expense: 95.3, extra: { optional: 95 } }], [earned('2026-06', 100, 100.01)]))
    expect(brief(f.uses)).toEqual({ saved: 4.7, optional: 95 })
    expect(brief(f.sources)).toEqual({ C1: 100.01 })
  })

  it('names the problem instead of a picture that would not balance', () => {
    const months = ['2026-01', '2026-02'], flows = periodFlows(rowsOf([JAN, FEB]), months)
    expect(incomeFlow(null, [], months, [])).toEqual({ problem: 'noRate' })
    expect(incomeFlow(flows, [], months, [extraOf(JAN), { month: '2026-02', member: null, noRate: true }])).toEqual({ problem: 'noRate' })
    expect(run([JAN], [earned('2026-01', 5000, null, 100)])).toEqual({ problem: 'noRate' })
    expect(run([JAN, { ...FEB, extra: { ...FEB.extra, linesExceed: true } }])).toEqual({ problem: 'linesExceed', month: '2026-02' })
    expect(run([JAN, FEB], [earned('2026-02', 5200, 5300)])).toEqual({ problem: 'linesExceed', month: '2026-02' })
    expect(run([{ month: '2026-04', income: -100, expense: 0 }])).toEqual({ problem: 'negativeIncome' })
  })

  it('reads only the extras of its person and the months of the period', () => {
    const others: FlowExtra[] = [{ month: '2026-01', member: 'Alex', noRate: true }, { month: '2025-12', member: null, noRate: true }]
    expect(ok(incomeFlow(periodFlows(rowsOf([JAN]), ['2026-01']), [earned('2025-12', 10, 50)], ['2026-01'], [extraOf(JAN), ...others]))).toEqual(ok(run([JAN])))
  })

  it('lists the loans opened in the period', () => {
    expect(ok(run([{ ...JAN, extra: { ...JAN.extra, newLoans: ['Car'] } }, FEB])).newLoans).toEqual(['Car'])
  })
})

const { snapshot } = await demoFamilyData()

describe('the English demo family’s year (October 2025 – September 2026)', () => {
  const months = periodMonths(flowMonths(snapshot.cashflow.rows), '2026-09', 'year')
  const of = (member: string | null) => {
    const own = member === null ? snapshot : flowsOf(snapshot, member)
    return ok(incomeFlow(periodFlows(own.cashflow.rows, months), own.income.months, months, snapshot.flowExtras, member))
  }
  const family = of(null)

  it('earned 175,050, saved 30,861 and paid down 11,084 of debt', () => {
    expect(family.total).toBeCloseTo(175050, 0)
    expect(family.net).toBeCloseTo(30861, 0)
    expect(family.paidDown).toBeCloseTo(11084, 0)
    expect(family.interest).toBeCloseTo(25693, 0)
    expect(family.uses.map(u => [u.key, Math.round(u.amount)])).toEqual([['saved', 30861], ['loans', 36777], ['mandatory', 52890], ['optional', 38600], ['notSplit', 15922]])
    balanced(family)
  })

  it('its people’s pictures balance and add up to the family’s', () => {
    const people = snapshot.members.map(of)
    expect(people.length).toBeGreaterThan(1)
    people.forEach(balanced)
    for (const key of ['net', 'paidDown', 'interest', 'invested'] as const) expect(people.reduce((n, f) => n + f[key], 0)).toBeCloseTo(family[key], 1)
  })
})
