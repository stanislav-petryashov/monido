import { latestMonth, monthOf, shiftMonth } from './dates'
import { convertRounded, round2, roundTo } from './fx'
import type { CategorisedMonth } from './spending'
import type { CashflowInput, CashflowRowBase, LoanPaymentInput, MonthFlow, MonthTotals, OpenLoan, RateLookup, SavingsSummary } from './types'

/** Every row converted to the `base` currency at the rate of the first day of its month. */
export function convertCashflow(rows: CashflowInput[], rateAt: RateLookup, base: string): CashflowRowBase[] {
  return rows
    .map(r => {
      const month = monthOf(r.date)
      const rates = rateAt(`${month}-01`)
      const toBase = (v: number) => convertRounded(v, r.currency, base, rates)
      return {
        month, bank: r.bank, member: r.member, currency: r.currency,
        active: r.active_income, passive: r.passive_income, expense: r.expense,
        activeBase: toBase(r.active_income), passiveBase: toBase(r.passive_income), expenseBase: toBase(r.expense),
      }
    })
    .sort(byMonthMemberName)
}

/** Loan payments as expense rows of the loan, at the rate of the first day of their month; the member comes from the loan (none for a deleted one). */
export function convertLoanPayments(
  payments: LoanPaymentInput[], loans: { name: string; member: string }[], rateAt: RateLookup, base: string,
): CashflowRowBase[] {
  return payments.map(p => {
    const month = monthOf(p.date)
    return {
      month, bank: p.loan_name, member: loans.find(l => l.name === p.loan_name)?.member ?? '', currency: p.currency, loan: true as const,
      active: 0, passive: 0, expense: p.amount,
      activeBase: 0, passiveBase: 0, expenseBase: convertRounded(p.amount, p.currency, base, rateAt(`${month}-01`)),
    }
  })
}

/** The items by key, each group in the items' order (Map.groupBy, which ES2023 lacks). */
export function groupBy<T, K>(items: readonly T[], key: (item: T) => K): Map<K, T[]> {
  const out = new Map<K, T[]>()
  for (const item of items) {
    const k = key(item)
    const group = out.get(k)
    if (group) group.push(item)
    else out.set(k, [item])
  }
  return out
}

/** Rows in the display order: month, member, name. */
export const byMonthMemberName = (a: CashflowRowBase, b: CashflowRowBase) =>
  a.month.localeCompare(b.month) || a.member.localeCompare(b.member) || a.bank.localeCompare(b.bank)

/** The latest month with cash-flow rows — the «closed» month all monthly metrics use. */
export function closedMonth(rows: { month: string }[]): string | null {
  return latestMonth(rows.map(r => r.month))
}

/** The rows' sums; null — a row has no rate, so the sums are unknown, not that amount short */
function totals(rows: CashflowRowBase[]) {
  if (rows.some(ratelessRow)) return null
  let active = 0, passive = 0, expense = 0
  for (const r of rows) {
    active += r.activeBase!
    passive += r.passiveBase!
    expense += r.expenseBase!
  }
  return { active, passive, expense, income: active + passive }
}

/** The month's totals; null — a row of the month has no rate */
export function monthTotals(rows: CashflowRowBase[], month: string): MonthTotals | null {
  const t = totals(rows.filter(r => r.month === month))
  return t && {
    month, income: round2(t.income), active: round2(t.active), passive: round2(t.passive),
    expense: round2(t.expense), net: round2(t.income - t.expense),
  }
}

/** Each month with rows, oldest first; a month with a rateless row has null totals (a gap on a chart) */
export function trend(rows: CashflowRowBase[]): MonthFlow[] {
  return [...groupBy(rows, r => r.month)].sort(([a], [b]) => a.localeCompare(b))
    .map(([month, group]) => monthTotals(group, month) ?? { month, income: null, active: null, passive: null, expense: null, net: null })
}

/** Rows from `startMonth` to `endMonth`, both inclusive; a null start keeps all earlier months. */
export function windowRows(rows: CashflowRowBase[], endMonth: string | null, startMonth: string | null): CashflowRowBase[] {
  if (!endMonth) return []
  const start = startMonth ?? ''
  return rows.filter(r => r.month >= start && r.month <= endMonth)
}

/** Savings rate, %: (income − expenses) ÷ income, to the one decimal every page shows (a second rounding made 35.65 of 35.6502, then 35.6); null without income. One formula for cash flow and health. */
export function savingsRate(income: number, expense: number): number | null {
  return income > 0 ? roundTo(((income - expense) / income) * 100, 1) : null
}

/** How many months of expenses liquid money covers; null without expenses. */
export function emergencyMonths(liquid: number, expense: number): number | null {
  return expense > 0 ? liquid / expense : null
}

/** The months of the "now" averages (`avg3m`, the advisor's figures), ending at the closed month */
export const AVERAGE_MONTHS = 3
/** The months of the planning baseline (`avg12m`: the goals plan's savings), ending at the closed month: a whole year, so seasonal and yearly costs count at their real frequency */
export const PLAN_MONTHS = 12

/** A row with an amount that had no rate: its month's totals are unknown, not that amount short. */
export const ratelessRow = (r: CashflowRowBase) => r.activeBase === null || r.passiveBase === null || r.expenseBase === null

/** The rows of the `months` up to `endMonth` that monthly averages read: a month with a rateless row is left out. */
export function averagedRows(rows: CashflowRowBase[], endMonth: string | null, months: number): CashflowRowBase[] {
  const rateless = new Set(rows.filter(ratelessRow).map(r => r.month))
  return windowRows(rows, endMonth, endMonth && Number.isFinite(months) ? shiftMonth(endMonth, -(months - 1)) : null)
    .filter(r => !rateless.has(r.month))
}

/** Monthly averages over the window (`averagedRows`); the divisor is the number of months with data. */
export function summarize(rows: CashflowRowBase[], endMonth: string | null, months: number): SavingsSummary {
  const window = averagedRows(rows, endMonth, months)
  const n = new Set(window.map(r => r.month)).size
  const t = totals(window)!
  const d = Math.max(1, n)
  // net is income − expenses of the rounded figures: a text quoting all three never differs by a cent
  const income = round2(t.income / d)
  const expense = round2(t.expense / d)
  return {
    months: n,
    incomePerMonth: income,
    expensePerMonth: expense,
    passivePerMonth: round2(t.passive / d),
    netPerMonth: round2(income - expense),
    ratePct: savingsRate(t.income, t.expense),
  }
}

interface PlanSource {
  asOf: { closedMonth: string | null }
  cashflow: { rows: CashflowRowBase[]; avg12m: SavingsSummary; loansInExpenses: { member: string; perMonth: number }[] }
  income: { months: CategorisedMonth[] }
  openLoans: OpenLoan[]
}

/** The closed months' income filed under one-off categories (a bonus, a tax refund), by month; an amount without a rate counts as none */
export const oneOffIncome = (month: CategorisedMonth): number => month.categories.reduce((sum, c) => sum + (c.oneOff ? c.amountBase ?? 0 : 0), 0)

/** What the loans running now ask for a month, in the base currency: the next payment of each (a loan without a rate left out, see `ratelessLoans`). The one figure of the plan, the payment share and the advisor. */
export const loanPaymentsBase = (loans: OpenLoan[]): number => round2(loans.reduce((sum, l) => sum + (l.next?.paymentBase ?? 0), 0))
export const ratelessLoans = (loans: OpenLoan[]): OpenLoan[] => loans.filter(l => l.next?.paymentBase === null)

/**
 * What the goals, the spending money and the advisor plan with: the year's averages (`avg12m`) without the income that is not
 * expected to repeat, and with the payments of the loans running now in place of those paid in the year: a new loan counts whole at
 * once, a repaid one no more. One-off expenses stay in: a family meets some every year.
 */
export function planYear({ asOf, cashflow: { rows, avg12m, loansInExpenses }, income, openLoans }: PlanSource): { months: number; income: number; loans: number; living: number; expense: number; net: number } {
  const window = averagedRows(rows, asOf.closedMonth, PLAN_MONTHS)
  const averaged = new Set(window.map(r => r.month)), divisor = Math.max(1, avg12m.months)
  const oneOff = income.months.filter(m => averaged.has(m.month)).reduce((sum, m) => sum + oneOffIncome(m), 0)
  const regular = round2(Math.max(0, avg12m.incomePerMonth - oneOff / divisor))
  const paid = window.reduce((sum, r) => sum + (r.loan ? r.expenseBase! : 0), 0) / divisor + loansInExpenses.reduce((sum, l) => sum + l.perMonth, 0)
  const living = round2(Math.max(0, avg12m.expensePerMonth - paid)), loans = avg12m.months > 0 ? loanPaymentsBase(openLoans) : 0
  const expense = round2(living + loans)
  return { months: avg12m.months, income: regular, loans, living, expense, net: round2(regular - expense) }
}

/** What an emergency fund is counted in months of: the year's average monthly expenses (`avg12m`, loan payments included); null — no month with flows. One yardstick for health, the advisor and Available money. */
export const fundExpense = (year: SavingsSummary): number | null => (year.months > 0 ? year.expensePerMonth : null)

/** Income and expenses per member, in name order; null — a row of theirs has no rate */
export function flowsByMember(rows: CashflowRowBase[]): { member: string; income: number | null; expense: number | null }[] {
  return [...groupBy(rows, r => r.member)].sort(([a], [b]) => a.localeCompare(b)).map(([member, group]) => {
    const t = totals(group)
    return { member, income: t ? round2(t.income) : null, expense: t ? round2(t.expense) : null }
  })
}
