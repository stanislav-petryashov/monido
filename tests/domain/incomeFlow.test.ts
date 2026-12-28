import { describe, expect, it } from 'vitest'
import { flowMonths, periodFlows, periodMonths } from '../../src/domain/cashflowPeriod'
import { incomeFlow, type FlowPart, type IncomeFlow } from '../../src/domain/incomeFlow'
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
const brief = (parts: FlowPart[]) => Object.fromEntries(parts.map(p => [p.key, p.amount]))
const cents = (f: ReturnType<typeof ok>) => [Math.round([...f.kept, ...f.spent].reduce((n, p) => n + p.amount, 0) * 100), Math.round(f.total * 100), Math.round((f.income + f.taken) * 100)]
const balanced = (f: ReturnType<typeof ok>) => expect(new Set(cents(f)).size, String(cents(f))).toBe(1)

// January and February: 10,200 earned, 7,500 spent of which 2,000 loan payments (602 principal)
const JAN: Month = { month: '2026-01', income: 5000, expense: 3000, extra: { payments: 1000, principal: 300, invested: 500, mandatory: 2000, optional: 450 } }
const FEB: Month = { month: '2026-02', income: 5200, expense: 2500, extra: { payments: 1000, principal: 302, mandatory: 1900, optional: 300 } }

describe('incomeFlow', () => {
  it('splits the income into what was kept and what was spent, with shares of the whole bar', () => {
    const f = ok(run([JAN, FEB]))
    expect(brief(f.kept)).toEqual({ stayed: 2200, paidDown: 602, invested: 500 })
    expect(brief(f.spent)).toEqual({ mandatory: 3900, interest: 1398, optional: 750, notSplit: 850 })
    expect(f).toMatchObject({ total: 10200, income: 10200, net: 2700, saved: 3302, taken: 0 })
    expect(f.spent[0]!.share).toBeCloseTo(38.235, 2)
    balanced(f)
  })

  it.each([
    ['deposits above what was left over come from the accounts', { ...JAN, extra: { ...JAN.extra, invested: 3000 } }, { paidDown: 300, invested: 3000 }, 2000],
    ['overspending comes from the family’s money', { ...JAN, expense: 9000 }, { paidDown: 300, invested: 500 }, 5500],
    ['withdrawals from investments are taken too', { ...JAN, extra: { ...JAN.extra, invested: -600 } }, { stayed: 1600, paidDown: 300 }, 600],
  ])('%s', (_, month, kept, taken) => {
    const f = ok(run([month]))
    expect(brief(f.kept)).toEqual(kept)
    expect(f.taken).toBe(taken)
    balanced(f)
  })

  it('a month without categories: its spending is not split', () => {
    expect(brief(ok(run([{ ...FEB, extra: { payments: 1000, principal: 302 } }])).spent)).toEqual({ interest: 698, notSplit: 2500 })
  })

  it('a cent the lines’ own rounding leaves goes to the spending, never to the kept parts', () => {
    const f = ok(run([{ month: '2026-06', income: 100, expense: 95, extra: { optional: 95.01 } }]))
    expect(brief(f.spent)).toEqual({ optional: 95 })
    expect(brief(ok(run([{ month: '2026-06', income: 100, expense: 5, extra: { optional: 5.01, invested: 95 } }])).kept)).toEqual({ invested: 95 })
    balanced(f)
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

const { snapshot } = await demoFamilyData()

describe('the English demo family’s year (October 2025 – September 2026)', () => {
  const rows = snapshot.cashflow.rows
  const months = periodMonths(flowMonths(rows), '2026-09', 'year')
  const of = (member: string | null) => ok(incomeFlow(periodFlows(rows.filter(r => member === null || r.member === member), months), months, snapshot.flowExtras, member))
  const family = of(null)

  it('earned 175,049.95 and kept 41,945.11', () => {
    expect(family).toMatchObject({ total: 175049.95, income: 175049.95, net: 30860.89, saved: 41945.11, taken: 0 })
    expect(brief(family.kept)).toEqual({ stayed: 26660.89, paidDown: 11084.22, invested: 4200 })
    expect(brief(family.spent)).toEqual({ mandatory: 52890, interest: 25693.14, optional: 38600, notSplit: 15921.7 })
  })

  it('its people’s pictures balance and add up to the family’s income, debt paid and deposits', () => {
    const people = snapshot.members.map(of)
    expect(people.length).toBeGreaterThan(1)
    people.forEach(balanced)
    const total = (pick: (f: ReturnType<typeof ok>) => number) => Math.round(people.reduce((n, f) => n + pick(f), 0) * 100) / 100
    expect(total(f => f.income)).toBe(family.income)
    expect(total(f => f.net)).toBe(family.net)
    expect(total(f => brief(f.kept).paidDown ?? 0)).toBe(11084.22)
    expect(total(f => brief(f.kept).invested ?? 0)).toBe(4200)
  })
})
