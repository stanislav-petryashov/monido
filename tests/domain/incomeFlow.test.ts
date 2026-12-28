import { describe, expect, it } from 'vitest'
import { flowMonths, periodFlows, periodMonths } from '../../src/domain/cashflowPeriod'
import { incomeFlow, type IncomeFlow } from '../../src/domain/incomeFlow'
import type { CashflowRowBase, FlowExtra } from '../../src/domain/types'
import { demoFamilyData } from '../helpers/demoFamily'

type Extra = Exclude<FlowExtra, { noRate: true }>
/** One month: the income, the account's expenses, the loan payment on top of them, and the month's extra */
interface Month { month: string; income: number; expense: number; extra?: Partial<Extra> }

const extraOf = (m: Month): Extra => ({ month: m.month, member: null, payments: 0, principal: 0, invested: 0, mandatory: 0, optional: 0, newLoans: [], ...m.extra })
const rowsOf = (months: Month[]) => months.map((m): CashflowRowBase => {
  const expense = m.expense + (m.extra?.payments ?? 0)
  return { month: m.month, bank: 'Lumiora', member: 'Robin', currency: 'USD', active: m.income, passive: 0, expense, activeBase: m.income, passiveBase: 0, expenseBase: expense }
})
const run = (months: Month[]) => incomeFlow(periodFlows(rowsOf(months), months.map(m => m.month)), months.map(m => m.month), months.map(extraOf))
const ok = (f: IncomeFlow) => {
  if ('problem' in f) throw new Error(`a problem: ${f.problem}`)
  return f
}
const brief = (parts: { key: string; amount: number }[]) => Object.fromEntries(parts.map(p => [p.key, p.amount]))
const total = (parts: { amount: number }[]) => parts.reduce((n, p) => n + p.amount, 0)
/** What the card shows adds up: the sentence to the income, the lists to their heads, the bar to its whole */
const balanced = (f: ReturnType<typeof ok>) => {
  expect(f.spent + f.net + f.paidDown).toBe(f.income)
  expect(total(f.spentOn)).toBe(f.spent)
  expect(f.parts.reduce((n, p) => n + p.width, 0)).toBeCloseTo(100, 6)
  for (const n of [f.income, f.net, f.spent, f.paidDown]) expect(Number.isInteger(n)).toBe(true)
}

// January and February: 10,200 earned, 7,500 spent of which 2,000 loan payments (602 principal)
const JAN: Month = { month: '2026-01', income: 5000, expense: 3000, extra: { payments: 1000, principal: 300, invested: 500, mandatory: 2000, optional: 450 } }
const FEB: Month = { month: '2026-02', income: 5200, expense: 2500, extra: { payments: 1000, principal: 302, mandatory: 1900, optional: 300 } }

describe('incomeFlow', () => {
  it('splits the income into what was spent, saved and paid down, with shares of the income', () => {
    const f = ok(run([JAN, FEB]))
    expect(f).toMatchObject({ income: 10200, net: 2700, paidDown: 602, spent: 6898 })
    expect(brief(f.parts)).toEqual({ saved: 2700, paidDown: 602, spent: 6898 })
    expect(f.parts[0]!.share).toBeCloseTo(26.47, 2)
    expect(brief(f.spentOn)).toEqual({ mandatory: 3900, interest: 1398, optional: 750, notSplit: 850 })
    expect(brief(f.moved)).toEqual({ stayed: 2200, invested: 500 })
    balanced(f)
  })

  it.each([
    ['deposits above what was saved came from the accounts', 3000, 3000, { fromAccounts: 2000, invested: 3000 }],
    ['a withdrawal from investments stayed on the accounts', 3000, -600, { stayed: 1600, fromInvestments: 600 }],
    ['no deposits: nothing to tell apart', 3000, 0, {}],
    ['overspent while investing', 9000, 500, { fromAccounts: 5500, invested: 500 }],
  ])('%s', (_, expense, invested, moved) => {
    const f = ok(run([{ ...JAN, expense, extra: { ...JAN.extra, invested } }]))
    expect(brief(f.moved)).toEqual(moved)
    balanced(f)
  })

  it('overspent: no saved part, the bar is what was spent and repaid, the shares stay of the income', () => {
    const f = ok(run([{ ...JAN, expense: 9000 }]))
    expect(f).toMatchObject({ income: 5000, net: -5000, paidDown: 300, spent: 9700 })
    expect(brief(f.parts)).toEqual({ paidDown: 300, spent: 9700 })
    expect(f.parts.map(p => p.share)).toEqual([6, 194])
    balanced(f)
  })

  it('the debt paid can be more than what was saved, and a period can have no debt or no income', () => {
    expect(brief(ok(run([{ month: '2026-03', income: 1000, expense: 100, extra: { payments: 880, principal: 700 } }])).parts)).toEqual({ saved: 20, paidDown: 700, spent: 280 })
    expect(brief(ok(run([{ month: '2026-03', income: 1000, expense: 400 }])).parts)).toEqual({ saved: 600, spent: 400 })
    expect(ok(run([{ month: '2026-03', income: 0, expense: 400 }])).parts).toEqual([{ key: 'spent', amount: 400, share: null, width: 100 }])
  })

  it('a month without categories: its spending is not split', () => {
    expect(brief(ok(run([{ ...FEB, extra: { payments: 1000, principal: 302 } }])).spentOn)).toEqual({ interest: 698, notSplit: 2500 })
  })

  it('the shown whole amounts add up: spending takes the unit the rounding leaves', () => {
    const f = ok(run([{ month: '2026-06', income: 1000.4, expense: 499.7, extra: { payments: 100.2, principal: 50.6, mandatory: 249.4, optional: 249.4 } }]))
    expect(f).toMatchObject({ income: 1000, net: 401, paidDown: 51, spent: 548 })
    balanced(f)
    // the lines' own rounding leaves a cent over the total: nothing of it shows
    expect(brief(ok(run([{ month: '2026-06', income: 100, expense: 95, extra: { optional: 95.01 } }])).spentOn)).toEqual({ optional: 95 })
  })

  it('names the problem instead of a picture that would not balance', () => {
    const months = ['2026-01', '2026-02'], flows = periodFlows(rowsOf([JAN, FEB]), months)
    expect(incomeFlow(null, months, [])).toEqual({ problem: 'noRate' })
    expect(incomeFlow(flows, months, [extraOf(JAN), { month: '2026-02', member: null, noRate: true }])).toEqual({ problem: 'noRate' })
    expect(run([JAN, { ...FEB, extra: { ...FEB.extra, linesExceed: true } }])).toEqual({ problem: 'linesExceed', month: '2026-02' })
    expect(run([{ month: '2026-04', income: -100, expense: 0 }])).toEqual({ problem: 'negativeIncome' })
  })

  it('reads only the extras of its person and months', () => {
    const others: FlowExtra[] = [{ month: '2026-01', member: 'Alex', noRate: true }, { month: '2025-12', member: null, noRate: true }]
    expect(ok(incomeFlow(periodFlows(rowsOf([JAN]), ['2026-01']), ['2026-01'], [extraOf(JAN), ...others]))).toEqual(ok(run([JAN])))
  })

  it('lists the loans opened in the period', () => {
    expect(ok(run([{ ...JAN, extra: { ...JAN.extra, newLoans: ['Car'] } }, FEB])).newLoans).toEqual(['Car'])
  })
})

it('a month that only repaid a loan still adds up to the income when every figure rounds up', () => {
  balanced(ok(run([{ month: '2026-01', income: 1000.1, expense: 0, extra: { payments: 100.6, principal: 100.5 } }])))
})

const { snapshot } = await demoFamilyData()

describe('the English demo family’s year (October 2025 – September 2026)', () => {
  const rows = snapshot.cashflow.rows
  const months = periodMonths(flowMonths(rows), '2026-09', 'year')
  const of = (member: string | null) => ok(incomeFlow(periodFlows(rows.filter(r => member === null || r.member === member), months), months, snapshot.flowExtras, member))
  const family = of(null)

  it('earned 175,050, saved 30,861 and paid down 11,084 of debt', () => {
    expect(family).toMatchObject({ income: 175050, net: 30861, paidDown: 11084, spent: 133105 })
    expect(brief(family.moved)).toEqual({ stayed: 26661, invested: 4200 })
    expect(brief(family.spentOn)).toEqual({ mandatory: 52890, interest: 25693, optional: 38600, notSplit: 15922 })
  })

  it('its people’s pictures balance and add up to the family’s, but for the units rounded', () => {
    const people = snapshot.members.map(of)
    expect(people.length).toBeGreaterThan(1)
    people.forEach(balanced)
    for (const key of ['income', 'net', 'paidDown'] as const) expect(Math.abs(people.reduce((n, f) => n + f[key], 0) - family[key])).toBeLessThanOrEqual(1)
  })
})
