// What a month's "Where the income went" needs beyond its cash flow: the loan payments and the scheduled principal inside
// them, the net deposits into investment accounts, the spending groups and the loans opened, for the family or for one of
// its members. Built server-side (the schedules, the transfers and the category lines live there) at the flows' rate, the
// month's first day: a foreign loan's payment and its principal at one rate, so a currency's move is not interest (it is
// in "What changed our net worth", at the month-end rate).
import { monthOf } from './dates'
import { convert, round2 } from './fx'
import type { LoanRow, ScheduleRow } from './loans'
import type { CategorisedMonth } from './spending'
import type { AccountTransferInput, CashflowRowBase, FlowExtra, RateLookup } from './types'

/** How far a month's lines may exceed its total: a cent, and half a cent for each amount converted and rounded alone */
const linesTolerance = (lines: number) => 0.01 + 0.005 * lines

/** `member` only names the result: the rows, loans, transfers and spending are already that member's (null — the family's) */
export function monthFlowExtras({ member = null, months, cashflow, spending, schedules, loans, transfers, rateAt, base }: {
  member?: string | null
  months: string[]; cashflow: CashflowRowBase[]; spending: CategorisedMonth[]; schedules: Map<string, ScheduleRow[]>; loans: LoanRow[]
  transfers: AccountTransferInput[]; rateAt: RateLookup; base: string
}): FlowExtra[] {
  return months.map((month): FlowExtra => {
    // the flows' rate (domain rule 2: a flow is the month's first day): the payment and its principal at one rate,
    // so a currency's move within the month is not called interest
    const rates = rateAt(`${month}-01`)
    const toBase = (amount: number, currency: string) => convert(amount, currency, base, rates)
    const noRate = { month, member, noRate: true as const }

    const paidOn = new Map<string, number>()
    let expense = 0, rowCount = 0
    for (const r of cashflow) {
      if (r.month !== month) continue
      if (r.expenseBase === null) return noRate
      expense += r.expenseBase
      rowCount += 1
      if (r.loan) paidOn.set(r.bank, (paidOn.get(r.bank) ?? 0) + r.expenseBase)
    }
    let payments = 0, principal = 0
    for (const [name, paid] of paidOn) {
      const payment = round2(paid)
      const loan = loans.find(l => l.name === name)
      const rows = (schedules.get(name) ?? []).filter(r => monthOf(r.date) === month)
      // a payment whose split is unknown (no such loan, no schedule row this month: paid late or after the schedule) is not
      // called interest: it stays with the expenses and so lands in Not split
      if (!loan || !rows.length) continue
      // the native sum to cents, then the rate, rounded once per loan and month: as capitalChange counts its debt paid
      const native = round2(rows.reduce((n, r) => n + r.principalPart, 0))
      const scheduled = native ? toBase(native, loan.currency) : 0
      if (scheduled === null) return noRate
      payments += payment
      principal += Math.min(round2(scheduled), payment)
    }

    let invested = 0
    for (const t of transfers) {
      if (monthOf(t.date) !== month) continue
      const amount = toBase(t.amount, t.currency)
      if (amount === null) return noRate
      invested += amount
    }

    const categories = spending.find(m => m.month === month)?.categories ?? []
    const groups = { mandatory: 0, optional: 0, loan_payment: 0 }
    for (const c of categories) {
      if (c.amountBase === null) return noRate
      groups[c.kind] += c.amountBase
    }
    const { mandatory, optional } = groups
    const linesExceed = mandatory + optional + payments - expense > linesTolerance(categories.length + rowCount)
    const newLoans = loans.filter(l => monthOf(String(l.issue_date).slice(0, 10)) === month).map(l => l.name)
    return {
      month, member, payments: round2(payments), principal: round2(principal), invested: round2(invested),
      mandatory: round2(mandatory), optional: round2(optional), newLoans, ...(linesExceed ? { linesExceed } : {}),
    }
  })
}
