import { describe, expect, it } from 'vitest'
import { extraForAll } from '../../src/domain/goals'
import { shareOut, spendingRoom } from '../../src/domain/spendingRoom'
import { SHARED_MEMBER } from '../../src/domain/names'
import type { GoalRow } from '../../src/domain/types'
import { demoFamilyData } from '../helpers/demoFamily'

const { snapshot, rows, build } = await demoFamilyData('ru-RU', 'RUB', new Date('2027-01-02T12:00:00Z'))
/** The family with other goals: each `[target, current, deadline, currency]` */
const withGoals = (...goals: [number, number, string, string?][]) => build({
  ...rows, goals: goals.map(([target, current, target_date, currency = 'RUB'], i): GoalRow => ({ id: `g${i}`, name: `Goal ${i}`, target, current, target_date, emoji: null, currency })),
})
const figures = (s: Parameters<typeof spendingRoom>[0]) => {
  const r = spendingRoom(s)
  if (!r) throw new Error('no figures')
  return r
}

describe('spendingRoom', () => {
  it('leaves the average income without the bonus less the loans and what the goals need; the rest is what the family lacks', () => {
    const r = figures(snapshot)
    expect(r).toMatchObject({ months: 12, perWeek: 44000, overdue: [] })
    expect([r.income, r.loans, r.goals, r.room, r.living, r.spare].map(Math.round)).toEqual([473023, 125553, 155796, 191673, 244673, -53000])
    expect(r.spare).toBeCloseTo(-extraForAll(snapshot, snapshot.goals.plan.monthlySavingsBase)!, 2)
  })

  it('when every goal makes its deadline, spares what the Goals page says is left', () => {
    const s = withGoals([120_000, 0, '2027-12-31'])
    expect(s.goals.plan.surplusBase).toBeGreaterThan(0)
    expect(figures(s).spare).toBeCloseTo(s.goals.plan.surplusBase!, 2)
  })

  it('without goals nothing is put aside for them', () => {
    const r = figures(withGoals())
    expect(r.goals).toBe(0)
    expect(r.room).toBeCloseTo(r.income - r.loans, 2)
  })

  it('a goal past its deadline, or due this month, is named and left out: no saving makes it; the rest still count', () => {
    const rest = figures(withGoals([1_200_000, 0, '2027-12-31']))
    for (const day of ['2026-06-30', '2027-01-31']) {
      const r = figures(withGoals([900_000, 0, day], [1_200_000, 0, '2027-12-31']))
      expect(r.overdue).toEqual(['Goal 0'])
      expect(r.goals).toBe(rest.goals)
      expect(r.room).toBe(rest.room)
    }
  })

  it('a reached goal past its deadline is no obstacle', () => {
    expect(figures(withGoals([100, 100, '2026-06-30'])).goals).toBe(0)
  })

  it('a family spending more than it earns is short by that and by all its goals need', () => {
    const s = withGoals([120_000, 0, '2027-12-31'])
    const { avg12m } = s.cashflow
    const short = { ...s, income: { months: [] }, cashflow: { ...s.cashflow, avg12m: { ...avg12m, expensePerMonth: avg12m.incomePerMonth + 5000, netPerMonth: -5000 } } }
    const r = figures(short)
    expect(r.goals).toBeCloseTo(extraForAll(short, 0)!, 2)
    expect(r.spare).toBeCloseTo(-5000 - r.goals, 2)
  })

  it('goals and loans that take the whole income leave nothing', () => {
    expect(figures(withGoals([90_000_000, 0, '2027-12-31'])).room).toBeLessThan(0)
  })

  it('at the start of history the averages are of the months there are', () => {
    const first = [...new Set(snapshot.cashflow.rows.map(r => r.month))].sort().at(-5)!
    const from = <T extends { month: string }>(list: T[]) => list.filter(r => r.month >= first)
    const r = figures({ ...snapshot, cashflow: { ...snapshot.cashflow, rows: from(snapshot.cashflow.rows), avg12m: { ...snapshot.cashflow.avg12m, months: 5 } } })
    expect(r.months).toBe(5)
    expect(r.loans).toBeCloseTo(from(snapshot.cashflow.rows).reduce((n, x) => n + (x.loan ? x.expenseBase! : 0), 0) / 5, 2)
  })

  it('says nothing without tracking, without months of income and expenses, and with a goal whose currency has no rate', () => {
    expect(spendingRoom({ ...snapshot, trackFlows: false })).toBeNull()
    expect(spendingRoom({ ...snapshot, cashflow: { ...snapshot.cashflow, rows: [], avg12m: { ...snapshot.cashflow.avg12m, months: 0 } } })).toBeNull()
    expect(spendingRoom(withGoals([100, 0, '2027-12-31', 'XXX']))).toBeNull()
  })
})

describe('what each person usually spends', () => {
  /** The demo's rows with some changed */
  const people = (change: (r: (typeof snapshot.cashflow.rows)[number]) => object) =>
    figures({ ...snapshot, cashflow: { ...snapshot.cashflow, rows: snapshot.cashflow.rows.map(r => ({ ...r, ...change(r) })) } }).people
  const [first, second] = snapshot.members as [string, string]

  it('is their average without the loans, in the family\'s order, and adds up to the family\'s', () => {
    const r = figures(snapshot)
    expect(r.people.map(p => p.member)).toEqual([first, second])
    expect(r.people.reduce((n, p) => n + p.living, 0)).toBeCloseTo(r.living, 1)
  })

  it('payments that only sit in the accounts\' expenses are taken from everyone, so the people still add up', () => {
    const mixed = figures(build({ ...rows, loanPayments: [], loans: rows.loans.map(l => ({ ...l, member: first })) }))
    expect(mixed.living).toBeLessThan(figures(snapshot).living - 100_000)
    expect(mixed.people).toHaveLength(2)
    expect(mixed.people.reduce((n, p) => n + p.living, 0)).toBeCloseTo(mixed.living, 1)
  })

  it('expenses that were all loan payments leave nobody\'s own spending', () => {
    const r = figures({ ...snapshot, cashflow: { ...snapshot.cashflow, loansInExpenses: 1e9 } })
    expect([r.living, r.people]).toEqual([0, []])
  })

  it('joint and nobody\'s spending is one line, the last', () => {
    const months = [...new Set(snapshot.cashflow.rows.map(r => r.month))].sort()
    const all = people(r => (r.member === first && !r.loan ? { member: r.month === months.at(-1) ? '' : SHARED_MEMBER } : {}))
    expect(all.map(p => p.member)).toEqual([second, SHARED_MEMBER])
  })

  it('someone who spends nothing has no line', () => {
    expect(people(r => (r.member === first && !r.loan ? { expenseBase: 0 } : {}))).toHaveLength(1)
    expect(people(() => ({ member: first })).map(p => p.member)).toEqual([first])
  })
})

it('shares are in proportion, whole, and add up: the largest takes the rounding', () => {
  expect(shareOut(100, [1, 1, 1])).toEqual([34, 33, 33])
  expect(shareOut(191_674, [136_173, 108_500])).toEqual([106_676, 84_998])
  expect(shareOut(1, [1, 5])).toEqual([0, 1])
})
