// What a month's "Where the money came from and where it went" needs beyond its cash flow: the loan payments and the scheduled principal inside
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

/** A family rounds what it pays: recorded payments this close to the schedules' sum cover them */
const COVERS = 0.01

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
    const native = (name: string, pick: (r: ScheduleRow) => number) =>
      round2((schedules.get(name) ?? []).filter(r => monthOf(r.date) === month).reduce((n, r) => n + pick(r), 0))
    // Several loans paid in one line are filed under one of them: payments that match the sum of the month's schedules
    // repay every one. For a member the rule sees that member's loans only, so the people may add up to less than the family.
    const due = loans.filter(l => (schedules.get(l.name) ?? []).some(r => monthOf(r.date) === month)
      && !(l.status === 'closed' && l.closed_date && monthOf(String(l.closed_date)) < month))
    const plan = due.map(l => toBase(native(l.name, r => r.scheduledPayment), l.currency))
    const parts = due.map(l => toBase(native(l.name, r => r.principalPart), l.currency))
    const planned = plan.reduce<number>((n, v) => n + (v ?? Number.NaN), 0)
    const recorded = due.reduce((n, l) => n + (paidOn.get(l.name) ?? 0), 0)
    // the tolerance stays under a small loan's payment, so that missing it is not taken for rounding
    const unpaid = due.flatMap((l, i) => (paidOn.get(l.name) ? [] : plan[i] ?? Number.NaN))
    const covered = recorded > 0 && unpaid.length > 0 && Math.abs(recorded - planned) <= Math.min(Math.max(1, COVERS * planned), Math.min(...unpaid) / 2)

    let payments = 0, principal = 0
    for (const [name, paid] of paidOn) {
      const payment = round2(paid)
      const loan = loans.find(l => l.name === name)
      const rows = (schedules.get(name) ?? []).filter(r => monthOf(r.date) === month)
      // a payment whose split is unknown (no such loan, no schedule row this month: paid late or after the schedule) is not
      // called interest: it stays with the expenses and so lands in Not split
      if (!loan || !rows.length) continue
      // the native sum to cents, then the rate, rounded once per loan and month: as capitalChange counts its debt paid
      const part = native(name, r => r.principalPart)
      const scheduled = part ? toBase(part, loan.currency) : 0
      if (scheduled === null) return noRate
      payments += payment
      principal += Math.min(round2(scheduled), payment)
    }
    if (covered) principal = Math.min(parts.reduce<number>((n, v) => n + round2(v ?? 0), 0), payments)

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
