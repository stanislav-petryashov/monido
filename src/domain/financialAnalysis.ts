// Question-led financial analysis. Every result uses closed monthly observations; unknown is never zero.
import { averagedRows, fundExpense, PLAN_MONTHS } from './cashflow'
import { MONTH_RE, shiftMonth } from './dates'
import { round2 } from './fx'
import type { FinanceSnapshot } from './types'

const finite = (n: number | null): n is number => n !== null && Number.isFinite(n)
const flowKnown = (s: FinanceSnapshot, month: string) => {
  if (!s.analysisMonths.find(m => m.month === month)?.cashflow) return false
  const rows = s.cashflow.rows.filter(r => r.month === month)
  return rows.length > 0 && rows.every(r => [r.activeBase, r.passiveBase, r.expenseBase].every(finite))
}
/** A closed month's income and expenses in the base currency; null while any of its flows is unknown */
export function monthFlow(s: FinanceSnapshot, month: string): { income: number; expense: number } | null {
  if (!flowKnown(s, month)) return null
  const rows = s.cashflow.rows.filter(r => r.month === month)
  return { income: rows.reduce((n, r) => n + r.activeBase! + r.passiveBase!, 0), expense: rows.reduce((n, r) => n + r.expenseBase!, 0) }
}

/**
 * How long the money at hand lasts when only `incomeLeft` of the usual income comes in: the year's averages
 * (`avg12m`), known one-off income left out. Without income it is the emergency fund. `covers`: that income pays
 * the usual expenses, the money does not run out. Null — the money or the expenses are unknown.
 */
export function monthsLasting(s: FinanceSnapshot, incomeLeft: 0 | 0.5): { months: number | null; covers: boolean; money: number; expense: number; income: number } | null {
  const year = s.cashflow.avg12m, money = s.moneyAtHand, expense = fundExpense(year)
  if (money === null || !expense) return null
  const averaged = new Set(averagedRows(s.cashflow.rows, s.asOf.closedMonth, PLAN_MONTHS).map(r => r.month))
  const oneOff = s.income.months.filter(m => averaged.has(m.month)).flatMap(m => m.categories).filter(c => c.oneOff).reduce((sum, c) => sum + (c.amountBase ?? 0), 0)
  const income = round2(Math.max(0, year.incomePerMonth - oneOff / year.months))
  const gap = expense - income * incomeLeft
  return { months: gap > 0 ? round2(money / gap) : null, covers: gap <= 0, money, expense, income }
}

export interface ForecastInput {
  month: string; horizon: 3 | 6 | 12; starting: number; income: number; expense: number; reserve: number
  incomeLossPct: number; lossMonths: number; expenseIncreasePct: number; purchase: number; purchaseMonth: number; goalContribution: number
}

/** Finite monthly what-if, no yield assumptions and no automatic sale of investments. */
export function forecastCash(input: ForecastInput) {
  const { month, horizon, starting, income, expense, reserve, incomeLossPct, lossMonths, expenseIncreasePct, purchase, purchaseMonth, goalContribution } = input
  if (!MONTH_RE.test(month) || ![3, 6, 12].includes(horizon)) return null
  if (![starting, income, expense, reserve, incomeLossPct, lossMonths, expenseIncreasePct, purchase, purchaseMonth, goalContribution].every(n => Number.isFinite(n) && n >= 0)) return null
  if (incomeLossPct > 100 || expenseIncreasePct > 300 || !Number.isInteger(lossMonths) || lossMonths > 12 || !Number.isInteger(purchaseMonth) || purchaseMonth < 1 || purchaseMonth > horizon) return null
  let previous = { month, baseline: starting, stress: starting }
  const points = [previous]
  for (let i = 1; i <= horizon; i++) {
    const monthlyIncome = income * (i <= lossMonths ? 1 - incomeLossPct / 100 : 1)
    previous = { month: shiftMonth(month, i), baseline: round2(previous.baseline + income - expense - goalContribution),
      stress: round2(previous.stress + monthlyIncome - expense * (1 + expenseIncreasePct / 100) - goalContribution - (i === purchaseMonth ? purchase : 0)) }
    points.push(previous)
  }
  return { points, minimum: Math.min(...points.map(p => p.stress)), belowReserve: points.find(p => p.stress < reserve)?.month ?? null,
    negative: points.find(p => p.stress < 0)?.month ?? null }
}
