// Properties of "How much the family can spend a month" (src/domain/spendingRoom.ts): the lines add up to the amount, and the
// spare part is the same figure the goals plan gives, for any averages and goals.
import fc from 'fast-check'
import { expect, it } from 'vitest'
import { allocateGoals, extraForAll } from '../../../src/domain/goals'
import { spendingRoom } from '../../../src/domain/spendingRoom'
import type { GoalRow } from '../../../src/domain/types'
import { cents, month, runs } from '../../helpers/arbitraries'
import { makeSnapshot } from '../../helpers/snapshot'

const goals = fc.uniqueArray(fc.record({
  id: fc.constantFrom('car', 'flat', 'trip', 'school'), target: cents(100, 200_000), done: fc.integer({ min: 0, max: 120 }), deadline: month().filter(m => m >= '2031-08' && m <= '2046-05'),
}), { maxLength: 4, selector: g => g.id }).map(list => list.map((g): GoalRow => ({
  id: g.id, name: g.id, target: g.target, current: Math.round(g.target * g.done) / 100, target_date: `${g.deadline}-28`, emoji: null, currency: 'USD',
})))

it('income less the loans and the goals is the amount; the average spending and the spare part make it up', () => {
  const base = makeSnapshot()
  fc.assert(fc.property(goals, cents(0, 20_000), cents(0, 20_000), cents(0, 3_000), (gs, income, living, loan) => {
    const expense = living + loan, saving = Math.max(0, income - expense)
    const row = { month: base.asOf.closedMonth!, member: 'Robin', currency: 'USD', passive: 0, passiveBase: 0 }
    const s = makeSnapshot({
      trackFlows: true,
      openLoans: [{ ...base.openLoans[0]!, next: { date: '2031-07-15', payment: loan, paymentBase: loan } }],
      cashflow: {
        ...base.cashflow, loansInExpenses: [], avg12m: { months: 1, incomePerMonth: income, expensePerMonth: expense, passivePerMonth: 0, netPerMonth: income - expense, ratePct: null },
        rows: [{ ...row, bank: 'Bank', active: income, activeBase: income, expense: living, expenseBase: living }, { ...row, bank: 'Loan', loan: true, active: 0, activeBase: 0, expense: loan, expenseBase: loan }],
      },
      goals: { items: gs.map(g => ({ ...g, targetBase: g.target, currentBase: g.current })), plan: allocateGoals(gs, saving, new Date(`${base.asOf.today}T12:00:00Z`), {}, 'USD', undefined, base.expectedReturn), fire: null },
    })
    const r = spendingRoom(s)!
    expect(r.income - r.loans - r.goals).toBeCloseTo(r.room, 1)
    expect(r.living + r.spare).toBeCloseTo(r.room, 1)
    expect(r.goals).toBeGreaterThanOrEqual(0)
    if (income >= expense) expect(Math.abs(r.spare - (extraForAll(s, saving) === null ? Math.max(0, s.goals.plan.surplusBase!) : -extraForAll(s, saving)!))).toBeLessThan(0.05)
  }), runs(80))
})
