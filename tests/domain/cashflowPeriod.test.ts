import { describe, expect, it } from 'vitest'
import { cashflowFinding, cashflowPeriodView, categorySeries, categorySources, categoryUsual, compareMonths, expenseGroups, flowMonths, flowPeople, flowsOf, periodFlows, periodMembers, periodMonths, usualMonth } from '../../src/domain/cashflowPeriod'
import { unsplitTotals } from '../../src/domain/unsplitTotals'
import type { CategorisedMonth } from '../../src/domain/spending'
import type { CashflowRowBase } from '../../src/domain/types'
import { demoFamilyData } from '../helpers/demoFamily'

// the demo family on 12.11.2026: the figures of docs/superpowers/specs/2026-11-12-cashflow-mockup/data.js
const { snapshot, spending } = await demoFamilyData()
const rows = snapshot.cashflow.rows
const months = flowMonths(rows)
const SEP = ['2026-09']
const Q3 = ['2026-07', '2026-08', '2026-09']
const TRAVEL = snapshot.spending.months.at(-1)!.categories.find(c => c.name === 'Travel')!.categoryId

const row = (month: string, active: number, expense: number, over: Partial<CashflowRowBase> = {}): CashflowRowBase => ({
  month, bank: 'Lumiora Bank', member: 'Robin', currency: 'USD', active, passive: 0, expense, activeBase: active, passiveBase: 0, expenseBase: expense, ...over,
})

describe('periodMonths', () => {
  it('a month, a quarter, a year and all time end at the selected month', () => {
    expect(periodMonths(months, '2026-09', 'month')).toEqual(SEP)
    expect(periodMonths(months, '2026-09', 'quarter')).toEqual(Q3)
    expect(periodMonths(months, '2026-09', 'year')).toHaveLength(12)
    expect(periodMonths(months, '2026-09', 'all')).toEqual(months)
    expect(periodMonths(months, '2026-07', 'month')).toEqual(['2026-07'])
  })
})

describe('periodFlows and usualMonth', () => {
  it('September 2026 against the median of March–August', () => {
    expect(periodFlows(rows, SEP)).toMatchObject({ income: 14092.5, expense: 10508.93, net: 3583.57 })
    expect(periodFlows(rows, SEP)!.rate).toBe(25.4)
    const usual = usualMonth(rows, '2026-09')!
    expect(usual.months).toEqual(['2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08'])
    expect(usual).toMatchObject({ income: 13966.29, expense: 11327.93, net: 2701.17 })
    // June's repair is inside the six months: the median expense is higher than without it
    expect(usual.rate).toBeCloseTo(19.3, 1)
  })

  it('the quarter July–September: its sums, the average month and the usual over January–June', () => {
    const q = periodFlows(rows, Q3)!
    expect(q).toMatchObject({ months: 3, income: 41991.25, expense: 35568.96, net: 6422.29 })
    expect(q.rate).toBeCloseTo(15.3, 1)
    expect(q.perMonth.income).toBeCloseTo(13997.08, 2)
    expect(usualMonth(rows, '2026-07')!.months).toEqual(['2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06'])
  })

  it('the period sums to its months', () => {
    const year = periodMonths(months, '2026-09', 'year')
    const sum = year.reduce((n, m) => n + periodFlows(rows, [m])!.net, 0)
    expect(periodFlows(rows, year)!.net).toBeCloseTo(sum, 2)
  })

  it('fewer months at the start of history; none for all time', () => {
    expect(usualMonth(rows, months[2])!.months).toEqual(months.slice(0, 2))
    expect(usualMonth(rows, months[0])).toBeNull()
    const two = [row('2030-01', 1000, 900), row('2030-02', 1000, 500)]
    expect(usualMonth(two, '2030-03')).toMatchObject({ income: 1000, expense: 700, net: 300 })
  })

  it('a month with a rateless row has no totals and is not part of usual', () => {
    const r = [row('2030-01', 1000, 900), row('2030-02', 1000, 500, { expenseBase: null }), row('2030-03', 1000, 800)]
    expect(periodFlows(r, ['2030-02'])).toBeNull()
    expect(usualMonth(r, '2030-03')!.months).toEqual(['2030-01'])
  })
})

describe('categoryUsual', () => {
  const travel = (m: string[]) => categoryUsual(snapshot.spending.months, m).rows.find(r => r.id === TRAVEL)!

  it('Travel in the quarter: 4 600, 1 533,33 a month, usual 430 (January–June), +1 103,33', () => {
    expect(travel(Q3)).toMatchObject({ value: 4600, perMonth: 1533.33, usual: 430, usualCount: 6, delta: 1103.33 })
  })

  it('Travel in September: 390 against 425, though no month is fully split', () => {
    expect(snapshot.spending.months.every(m => (m.unallocatedBase ?? 0) > 0)).toBe(true)
    expect(travel(SEP)).toMatchObject({ value: 390, usual: 425, delta: -35 })
  })

  it('categories + unallocated = the month expenses, and the income the same', () => {
    const e = categoryUsual(snapshot.spending.months, SEP)
    expect(e.unallocated).toBe(1144.15)
    expect(e.rows.reduce((n, r) => n + r.value!, 0) + e.unallocated!).toBeCloseTo(10508.93, 2)
    const i = categoryUsual(snapshot.income.months, SEP)
    expect(i.unallocated).toBe(280)
    expect(i.rows.reduce((n, r) => n + r.value!, 0) + i.unallocated!).toBeCloseTo(14092.5, 2)
  })

  it('a year has categories in all 12 months and nothing before them to compare', () => {
    const e = categoryUsual(snapshot.spending.months, periodMonths(months, '2026-09', 'year'))
    expect(e.months).toHaveLength(12)
    expect(e.usualMonths).toBe(0)
    expect(e.rows.every(r => r.usual === null && r.delta === null)).toBe(true)
  })

  it('largest first', () => {
    const values = categoryUsual(snapshot.spending.months, SEP).rows.map(r => r.value!)
    expect(values).toEqual([...values].sort((a, b) => b - a))
  })

  const cat = (categoryId: number, amountBase: number | null) => ({ categoryId, name: `C${categoryId}`, kind: 'optional' as const, flow: 'expense' as const, oneOff: false, amountBase })
  const month = (m: string, categories: ReturnType<typeof cat>[], over: Partial<CategorisedMonth> = {}): CategorisedMonth =>
    ({ month: m, categories, allocatedBase: 0, totalBase: 100, unallocatedBase: 10, coveragePct: 90, ...over })

  it('a category usual before the period but without a line in it is 0 with its decrease', () => {
    const source = [month('2030-01', [cat(1, 40), cat(2, 50)]), month('2030-02', [cat(1, 60), cat(2, 50)]), month('2030-03', [cat(1, 70)])]
    const row = categoryUsual(source, ['2030-03']).rows.find(r => r.id === 2)!
    expect(row).toMatchObject({ value: 0, perMonth: 0, usual: 50, delta: -50 })
  })

  it('a fully split month without the category is a 0 in its usual; a partly split one says nothing', () => {
    const split = { unallocatedBase: 0 }
    const now = month('2030-07', [cat(1, 40), cat(9, 10)])
    const travel = (prior: CategorisedMonth[]) => categoryUsual([...prior, now], ['2030-07']).rows.find(r => r.id === 9)!
    expect(travel([month('2030-05', [cat(1, 40), cat(9, 86000)], split), month('2030-06', [cat(1, 40)], split)])).toMatchObject({ usual: 43000, usualCount: 2 })
    expect(travel([month('2030-05', [cat(9, 86000)], split), month('2030-06', [cat(1, 40)])])).toMatchObject({ usual: 86000, usualCount: 1 })
    expect(travel([month('2030-05', [cat(9, 300)], split), month('2030-06', [cat(9, null)], split)])).toMatchObject({ usual: 300, usualCount: 1 })
    // one trip in six months stays not usual, whether the others are fully split or not
    for (const over of [split, {}]) {
      const five = ['01', '02', '03', '04', '05'].map(m => month(`2030-${m}`, [cat(1, 40)], over))
      expect(travel([...five, month('2030-06', [cat(9, 86000)], over)])).toMatchObject({ usual: null, delta: null })
    }
  })

  it('unknown is not zero: a line or a total without a rate leaves the sum, the remainder or the total unknown', () => {
    const source = [month('2030-01', [cat(1, 40)]), month('2030-02', [cat(1, null), cat(2, 30)], { totalBase: null, unallocatedBase: null })]
    const p = categoryUsual(source, ['2030-02'])
    expect(p.rows.find(r => r.id === 1)).toMatchObject({ value: null, perMonth: null, delta: null, usual: 40 })
    expect(p.total).toBeNull()
    expect(p.unallocated).toBeNull()
    expect(categorySeries(source, 1).months).toEqual([{ month: '2030-01', value: 40 }, { month: '2030-02', value: null }])
  })
})

describe('a category opened', () => {
  it('Travel since October 2025, the largest month July with 3 820', () => {
    const s = categorySeries(snapshot.spending.months, TRAVEL)
    expect(s.months.map(m => m.month)).toEqual(['2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07', '2026-08', '2026-09'])
    expect(s.top).toEqual({ month: '2026-07', value: 3820 })
  })

  it('Travel in September comes from Bluefinch High-Yield Savings, 390', () => {
    expect(categorySources(spending, TRAVEL, '2026-09')).toEqual([{ bank: 'Bluefinch High-Yield Savings', member: 'Annika', currency: 'USD', amount: 390, other: false }])
  })

  it('the other sources (a card, cash) count too: the sources add up to the category', () => {
    const loans = snapshot.spending.months.at(-1)!.categories.find(c => c.kind === 'loan_payment')!
    const sources = categorySources(spending, loans.categoryId, '2026-09')
    expect(sources.every(s => s.other)).toBe(true)
    expect(sources.reduce((n, s) => n + s.amount, 0)).toBeCloseTo(loans.amountBase!, 2)
  })
})

describe('periodMembers', () => {
  it('the members add up to the totals; loan payments go to their owner', () => {
    const m = periodMembers(rows, SEP)
    expect(m.reduce((n, x) => n + x.income!, 0)).toBeCloseTo(14092.5, 2)
    expect(m.reduce((n, x) => n + x.expense!, 0)).toBeCloseTo(10508.93, 2)
    expect(m.find(x => x.member === 'Ryan')).toMatchObject({ income: 7240, expense: 6099.75, net: 1140.25, rate: 15.7 })
  })

  it('a member with a row without a rate has unknown figures, not zeros', () => {
    expect(periodMembers([row('2026-09', 100, 40, { expenseBase: null })], SEP)).toEqual([{ member: 'Robin', income: null, expense: null, net: null, rate: null }])
  })
})

describe('one person of the family', () => {
  it('are offered in the family’s order, and only when several have flows', () => {
    expect(flowPeople(snapshot)).toEqual(snapshot.members)
    expect(flowPeople({ members: snapshot.members, cashflow: { ...snapshot.cashflow, rows: rows.filter(r => r.member === 'Ryan') } })).toEqual([])
  })

  it('their flows and categories add up to the family’s, but for the sources without an account', () => {
    const own = snapshot.members.map(m => cashflowPeriodView(flowsOf(snapshot, m), 'month', null, months)!)
    expect(own.reduce((n, v) => n + v.flows!.expense, 0)).toBeCloseTo(10508.93, 2)
    const travel = (v: ReturnType<typeof cashflowPeriodView>) => v!.expenses.rows.find(r => r.id === TRAVEL)?.value ?? 0
    expect(own.reduce((n, v) => n + travel(v), 0)).toBeCloseTo(travel(cashflowPeriodView(snapshot, 'month', null)), 2)
  })

  it('keep the family’s months: one without their flows reads zero, not a hole', () => {
    const noJuly = { ...snapshot, cashflow: { ...snapshot.cashflow, rows: rows.filter(r => r.member !== 'Ryan' || r.month !== '2026-07') } }
    const view = cashflowPeriodView(flowsOf(noJuly, 'Ryan'), 'month', null, months)!
    expect(view.chart.find(m => m.month === '2026-07')).toEqual({ month: '2026-07', income: 0, active: 0, passive: 0, expense: 0, net: 0 })
  })
})

describe('a one-time category is not usual', () => {
  it('June’s repair has no usual in September and no zero row there; in June itself it is the period’s own line', () => {
    const repair = (rows: ReturnType<typeof categoryUsual>['rows']) => rows.find(r => r.name === 'Home repair')
    expect(repair(categoryUsual(snapshot.spending.months, SEP).rows)).toBeUndefined()
    expect(repair(categoryUsual(snapshot.spending.months, ['2026-06']).rows)).toMatchObject({ value: 7200, usual: null, delta: null })
  })
})

describe('cashflowFinding', () => {
  const sep = periodFlows(rows, SEP)!
  it('September: expenses 819 below the usual month', () => {
    const expenses = cashflowFinding(sep, usualMonth(rows, '2026-09'), null)!
    expect(expenses.key).toBe('cashflowPage.finding.expenseBelow')
    expect(expenses.params.amount).toBeCloseTo(819, 2)
  })

  it('the quarter: expenses above the usual month per month, most of all travel +1 103', () => {
    const q = periodFlows(rows, Q3)!
    const grew = categoryUsual(snapshot.spending.months, Q3).rows.reduce((a, b) => ((b.delta ?? 0) > (a.delta ?? 0) ? b : a))
    const expenses = cashflowFinding(q, usualMonth(rows, '2026-07'), grew)!
    expect(expenses.key).toBe('cashflowPage.finding.expenseAbovePerMonthTop')
    expect(expenses.params).toMatchObject({ delta: 1103.33 })
    expect(expenses.category?.name).toBe('Travel')
  })

  it('a category without a usual month is named when it outweighs the one that grew most', () => {
    const q = periodFlows(rows, Q3)!, usual = usualMonth(rows, '2026-07')
    const grew = categoryUsual(snapshot.spending.months, Q3).rows.reduce((a, b) => ((b.delta ?? 0) > (a.delta ?? 0) ? b : a))
    const rare = { ...grew, name: 'Repair', usual: null, delta: null, perMonth: 5000 }
    expect(cashflowFinding(q, usual, grew, rare)).toMatchObject({ key: 'cashflowPage.finding.expenseAbovePerMonthRare', params: { spent: 5000 }, category: { name: 'Repair' } })
    expect(cashflowFinding(q, usual, grew, { ...rare, perMonth: 10 })!.category).toMatchObject({ name: 'Travel' })
  })

  it('all time has no usual month to compare with', () => {
    expect(cashflowFinding(periodFlows(rows, months)!, null, null)).toBeNull()
  })
})

describe('cashflowPeriodView and unsplitTotals', () => {
  it('defaults to the last closed month; a month without flows falls back to it', () => {
    expect(cashflowPeriodView(snapshot, 'month', null)).toMatchObject({ last: '2026-09', end: '2026-09', months: SEP })
    expect(cashflowPeriodView(snapshot, 'month', '2026-10')!.end).toBe('2026-09')
    expect(cashflowPeriodView(snapshot, 'quarter', '2026-07')!.months).toEqual(['2026-05', '2026-06', '2026-07'])
  })

  it('counts the calendar months of the period beside its months with flows', () => {
    // June to August caught up with balances only: the year to September has 9 months with flows out of 12
    const gap = { ...snapshot, cashflow: { ...snapshot.cashflow, rows: snapshot.cashflow.rows.filter(r => !['2026-06', '2026-07', '2026-08'].includes(r.month)) } }
    const year = cashflowPeriodView(gap, 'year', '2026-09')!
    expect([year.months.length, year.calendarMonths]).toEqual([9, 12])
    expect(cashflowPeriodView(snapshot, 'year', '2026-09')!.calendarMonths).toBe(12)
  })

  it('counts closed months before the first month with flows too', () => {
    // every month to August closed with balances only, September the first with flows: the year has 1 recorded month of 12
    const late = { ...snapshot, cashflow: { ...snapshot.cashflow, rows: snapshot.cashflow.rows.filter(r => r.month >= '2026-09') } }
    const year = cashflowPeriodView(late, 'year', '2026-09')!
    expect([year.months.length, year.calendarMonths]).toEqual([1, 12])
  })

  it('the chart window: 13 months for a month or a quarter, 24 for a year, all for all time', () => {
    expect(cashflowPeriodView(snapshot, 'month', null)!.chart.map(m => m.month)).toHaveLength(13)
    expect(cashflowPeriodView(snapshot, 'quarter', null)!.chart).toHaveLength(13)
    expect(cashflowPeriodView(snapshot, 'year', null)!.chart).toHaveLength(24)
    expect(cashflowPeriodView(snapshot, 'all', null)!.chart).toHaveLength(months.length)
  })

  it('September leaves 1 144,15 of expenses unsplit; nothing once every line is split', () => {
    expect(unsplitTotals(snapshot)).toEqual({ month: '2026-09', expense: 1144.15, income: 280 })
    const split = (m: (typeof snapshot.spending.months)[number]) => ({ ...m, unallocatedBase: 0 })
    const done = { ...snapshot, spending: { ...snapshot.spending, months: snapshot.spending.months.map(split) }, income: { months: snapshot.income.months.map(split) } }
    expect(unsplitTotals(done)).toBeNull()
    expect(unsplitTotals({ ...snapshot, spending: { ...snapshot.spending, months: snapshot.spending.months.map(split) } })).toEqual({ month: '2026-09', expense: 0, income: 280 })
    expect(unsplitTotals({ ...snapshot, trackFlows: false })).toBeNull()
    // a remainder without a rate is unknown, not split
    const unknown = (m: (typeof snapshot.spending.months)[number]) => (m.month === '2026-09' ? { ...m, unallocatedBase: null } : split(m))
    expect(unsplitTotals({ ...done, spending: { ...snapshot.spending, months: snapshot.spending.months.map(unknown) } })).toEqual({ month: '2026-09', expense: null, income: 0 })
    // a month without a single line: all of it but the loan payments is without a category
    expect(unsplitTotals({ ...snapshot, spending: { ...snapshot.spending, months: [] } })!.expense).toBe(7444.15)
    // another closed month, asked for: its own remainder
    const august = snapshot.spending.months.find(m => m.month === '2026-08')!
    expect(unsplitTotals(done, '2026-08')).toBeNull()
    expect(unsplitTotals({ ...done, spending: { ...snapshot.spending, months: [{ ...august, unallocatedBase: 90 }] } }, '2026-08')).toEqual({ month: '2026-08', expense: 90, income: 0 })
  })
})

describe('expenseGroups', () => {
  const cat = (categoryId: number, kind: 'mandatory' | 'optional', amountBase: number | null) => ({ categoryId, name: `C${categoryId}`, kind, flow: 'expense', oneOff: false, amountBase })
  const period = (categories: ReturnType<typeof cat>[], unallocatedBase: number | null, totalBase: number) =>
    categoryUsual([{ month: '2026-09', categories, unallocatedBase, totalBase } as unknown as CategorisedMonth], SEP)

  it('a kind with its sum, the bars of the largest category, then what is not split', () => {
    const groups = expenseGroups(period([cat(1, 'mandatory', 300), cat(2, 'mandatory', 100), cat(3, 'optional', 400)], 200, 1000))
    expect(groups.map(g => [g.kind, g.amount, g.rows.map(r => r.bar)])).toEqual([
      ['mandatory', 400, [75, 25]], ['optional', 400, [100]], ['unallocated', 200, []],
    ])
  })

  it('all split: no remainder; an amount without a rate leaves its sum unknown and no bars', () => {
    expect(expenseGroups(period([cat(1, 'mandatory', 300)], 0.3, 300)).map(g => g.kind)).toEqual(['mandatory'])
    expect(expenseGroups(period([cat(1, 'mandatory', null), cat(3, 'optional', 400)], null, 1000)).map(g => [g.amount, g.rows[0]?.bar])).toEqual([
      [null, 0], [400, 0], [null, undefined],
    ])
  })
})

describe('compareMonths', () => {
  it('takes as many calendar months right before the period, or the same months a year earlier', () => {
    expect(compareMonths(rows, months, 'month', '2026-09', 'prev')).toEqual(['2026-08'])
    expect(compareMonths(rows, months, 'month', '2026-09', 'year')).toEqual(['2025-09'])
    expect(compareMonths(rows, months, 'quarter', '2026-09', 'prev')).toEqual(['2026-04', '2026-05', '2026-06'])
    expect(compareMonths(rows, months, 'quarter', '2026-09', 'year')).toEqual(['2025-07', '2025-08', '2025-09'])
  })
  it('a year has only the year before, all time nothing', () => {
    const long = Array.from({ length: 24 }, (_, i) => `${2025 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}`)
    const flat = long.map(m => row(m, 10, 5))
    expect(compareMonths(flat, long, 'year', '2026-12', 'prev')).toEqual(long.slice(0, 12))
    expect(compareMonths(flat, long, 'year', '2026-12', 'year')).toBeNull()
    expect(compareMonths(flat, long, 'all', '2026-12', 'prev')).toBeNull()
  })
  it('a hole, a month without a rate or the start of history leaves no base', () => {
    const own = ['2026-01', '2026-03', '2026-04']
    const list = own.map(m => row(m, 10, 5))
    expect(compareMonths(list, own, 'month', '2026-03', 'prev')).toBeNull()
    expect(compareMonths(list, own, 'month', '2026-01', 'prev')).toBeNull()
    expect(compareMonths([row('2026-03', 10, 5, { expenseBase: null }), row('2026-04', 10, 5)], own, 'month', '2026-04', 'prev')).toBeNull()
  })
  it('a person with nothing of their own in the base has nothing to compare with', () => {
    expect(compareMonths([row('2026-04', 10, 5)], ['2026-03', '2026-04'], 'month', '2026-04', 'prev')).toBeNull()
  })
})

describe('categoryUsual against a base period', () => {
  const line = (categoryId: number, amountBase: number | null) => ({ categoryId, name: `C${categoryId}`, kind: 'optional', flow: 'expense', oneOff: false, amountBase })
  const split = (month: string, unallocatedBase: number, ...categories: ReturnType<typeof line>[]) => ({ month, unallocatedBase, totalBase: 1000, categories }) as unknown as CategorisedMonth
  const against = (...data: CategorisedMonth[]) => categoryUsual(data, ['2026-04'], data.map(m => m.month).filter(m => m < '2026-04')).rows
  it('reads the average month of the base, a one-time category too', () => {
    const r = against(split('2026-02', 0, line(1, 100), line(2, 900)), split('2026-03', 0, line(1, 300)), split('2026-04', 0, line(1, 250)))
    expect(r.find(x => x.id === 1)).toMatchObject({ usual: 200, usualCount: 2, delta: 50 })
    expect(r.find(x => x.id === 2)).toMatchObject({ value: 0, usual: 450, delta: -450 })
  })
  it('a category the base has no line for was 0 in fully split months, unknown beside a remainder', () => {
    expect(against(split('2026-03', 0, line(1, 100)), split('2026-04', 0, line(2, 40))).find(x => x.id === 2)).toMatchObject({ usual: 0, delta: 40 })
    expect(against(split('2026-03', 50, line(1, 100)), split('2026-04', 0, line(2, 40))).find(x => x.id === 2)).toMatchObject({ usual: null, delta: null })
  })
  it('a line without a rate in the base leaves that category nothing to compare with', () => {
    expect(against(split('2026-03', 0, line(1, null)), split('2026-04', 0, line(1, 40)))[0]).toMatchObject({ usual: null, delta: null })
  })
  it('a base with no split month compares nothing', () => {
    expect(categoryUsual([split('2026-04', 0, line(1, 40))], ['2026-04'], ['2026-03']).rows[0]).toMatchObject({ usual: null, delta: null })
  })
})

describe('cashflowPeriodView compared', () => {
  it('names no category as the reason when none was recorded before the period: there is nothing to tell them apart by', () => {
    const view = cashflowPeriodView(snapshot, 'year', null)!
    const only = { ...snapshot, spending: { ...snapshot.spending, months: snapshot.spending.months.filter(m => view.months.includes(m.month)) } }
    expect(cashflowPeriodView(only, 'year', null)!.finding?.category).toBeUndefined()
  })

  it('offers the usual and every base there is; the finding stays against the usual', () => {
    const usual = cashflowPeriodView(snapshot, 'month', null)!, prev = cashflowPeriodView(snapshot, 'month', null, undefined, 'prev')!
    expect(usual.compare).toEqual({ vs: 'usual', options: [{ vs: 'usual', months: usual.usual!.months }, { vs: 'prev', months: ['2026-08'] }, { vs: 'year', months: ['2025-09'] }], base: usual.usual })
    const august = periodFlows(rows, ['2026-08'])!
    expect(prev.compare).toMatchObject({ vs: 'prev', base: { months: ['2026-08'], income: august.income, expense: august.expense, rate: august.rate } })
    expect(prev.finding).toEqual(usual.finding)
    expect(prev.usual).toEqual(usual.usual)
    expect(prev.expenses.rows.find(r => r.id === TRAVEL)!.usual).not.toBe(usual.expenses.rows.find(r => r.id === TRAVEL)!.usual)
  })
  it('a longer period is compared by the average month of its base, not its sum', () => {
    const q2 = periodFlows(rows, ['2026-04', '2026-05', '2026-06'])!
    const { base } = cashflowPeriodView(snapshot, 'quarter', null, undefined, 'prev')!.compare
    expect(base).toMatchObject({ income: q2.perMonth.income, expense: q2.perMonth.expense })
    expect(base!.income).toBeLessThan(q2.income / 2)
  })
  it('a base there is none for is the usual', () => {
    expect(cashflowPeriodView(snapshot, 'all', null, undefined, 'year')!.compare).toMatchObject({ vs: 'usual', options: [{ vs: 'usual' }], base: null })
  })
})
