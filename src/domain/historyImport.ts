// Importing the months before the wizard: month-end balances of the accounts from a spreadsheet, or balances with income,
// expenses and loan payments from bank statements (src/lib/statementImport.ts). Each month is closed whole.
// Pure: the server checks the plan against its data and writes it in one batch (src/server/historyImport.ts).
import { NAME_MAX } from './names'
import { ACCOUNT_CLASSES, accountKey } from './accounts'
import { MONTH_RE, monthEnd, monthOf, shiftMonth } from './dates'
import { prevFinishedMonth } from './monthClose'
import { allocationExcess } from './spending'
import type { AssetInput, CashflowInput, LoanPaymentInput, SpendingCategory } from './types'

/** One account of the import: a column of the sheet, or the account a long sheet names; `class` one of ACCOUNT_CLASSES */
export interface HistoryAccount { name: string; member: string; class: string; currency: string }
/** The sheet as the client read it: per month, the accounts' balances in `accounts` order; null — a blank cell */
export interface HistoryInput {
  accounts: HistoryAccount[]
  months: { month: string; values: (number | null)[] }[]
  /** Income and expenses from statements, `account` an index in `accounts`; absent: the import holds balances only */
  flows?: HistoryFlow[]
  /** Loan payments found in the statements: kept apart from the accounts' expenses */
  loans?: { month: string; name: string; amount: number }[]
}
export interface HistoryLine { categoryId: number; amount: number }
export interface HistoryFlow { account: number; month: string; active: number; passive: number; expense: number; items: HistoryLine[] }
/** An account's lines by category in a month */
export interface MonthLines { month: string; bank: string; member: string; items: HistoryLine[] }

/** What the plan checks the sheet against: the closed months, the accounts already recorded, the project's currencies and members */
export interface HistoryContext {
  closedMonths: string[]
  accounts: { name: string; member: string; class: string; currency: string }[]
  currencies: string[]
  members: string[]
  categories: SpendingCategory[]
  loans: { name: string; currency: string }[]
  today: Date
}

export type HistoryProblemCode =
  | 'no_months' | 'too_many_months' | 'too_many_accounts' | 'bad_month' | 'duplicate_month' | 'month_missing' | 'future_month'
  | 'not_before_closed' | 'not_adjacent' | 'bad_row'
  | 'bad_account' | 'duplicate_account' | 'unknown_currency' | 'owner_required' | 'unknown_member' | 'account_mismatch'
  | 'bad_value' | 'no_values' | 'blank_inside' | 'bad_flows' | 'unknown_loan'
/** A reason the sheet cannot be imported, as a code and its params for the text */
export interface HistoryProblem { code: HistoryProblemCode; params?: Record<string, string | number> }

export interface HistoryPlan {
  /** The months the import closes, oldest first */
  months: string[]
  balances: AssetInput[]
  /** Accounts that end inside the import (or are not in the history after it): closed at their last balance */
  closures: { name: string; member: string; closedMonth: string }[]
  cashflow: CashflowInput[]
  lines: MonthLines[]
  loanPayments: LoanPaymentInput[]
  /** Accounts the history does not have yet */
  newAccounts: number
  /** Empty — the plan can be written */
  problems: HistoryProblem[]
}

export const MAX_HISTORY_MONTHS = 600
export const MAX_HISTORY_ACCOUNTS = 100


/**
 * The plan of an import: only months before the first closed month, ending right before it (with nothing closed, at
 * the last finished month at the latest), with no month missing in between, every value a number or blank. An account
 * blank before its first balance opens later; blank after its last one it ends there (a closure); blank between them
 * would leave a month partial, so it is a problem. Nothing is written while there is a problem.
 */
export function planHistoryImport(input: HistoryInput, ctx: HistoryContext): HistoryPlan {
  const problems: HistoryProblem[] = []
  const add = (code: HistoryProblemCode, params?: HistoryProblem['params']) => { problems.push(params ? { code, params } : { code }) }
  const empty = (): HistoryPlan => ({ months: [], balances: [], closures: [], cashflow: [], lines: [], loanPayments: [], newAccounts: 0, problems })

  if (!input.months.length) { add('no_months'); return empty() }
  if (input.months.length > MAX_HISTORY_MONTHS) { add('too_many_months', { max: MAX_HISTORY_MONTHS }); return empty() }
  if (input.accounts.length > MAX_HISTORY_ACCOUNTS) { add('too_many_accounts', { max: MAX_HISTORY_ACCOUNTS }); return empty() }

  // the months
  const rows = [...input.months].sort((a, b) => a.month.localeCompare(b.month))
  const seen = new Set<string>()
  for (const r of rows) {
    if (!MONTH_RE.test(r.month)) add('bad_month', { month: r.month })
    else if (seen.has(r.month)) add('duplicate_month', { month: r.month })
    seen.add(r.month)
    if (r.values.length !== input.accounts.length) add('bad_row', { month: r.month })
  }
  if (problems.length) return empty()
  const months = rows.map(r => r.month)
  months.forEach((month, i) => {
    const prev = months[i - 1]
    if (prev !== undefined) for (let m = shiftMonth(prev, 1); m < month; m = shiftMonth(m, 1)) add('month_missing', { month: m })
  })
  // no_months returned early: there is a last month
  const last = months.at(-1)!
  const firstClosed = [...ctx.closedMonths].sort()[0] ?? null
  if (firstClosed === null) {
    const until = prevFinishedMonth(ctx.today)
    if (last > until) add('future_month', { month: months.find(m => m > until)! })
  } else if (last >= firstClosed) add('not_before_closed', { month: firstClosed })
  else if (last !== shiftMonth(firstClosed, -1)) add('not_adjacent', { month: shiftMonth(firstClosed, -1) })

  // the accounts
  const existing = new Map(ctx.accounts.map(a => [accountKey(a.name, a.member), a]))
  const keys = new Set<string>()
  let newAccounts = 0
  input.accounts.forEach((a, i) => {
    const name = a.name.trim()
    if (!name || name.length > NAME_MAX || !(ACCOUNT_CLASSES as readonly string[]).includes(a.class)) { add('bad_account', { column: i + 1 }); return }
    const key = accountKey(name, a.member)
    if (keys.has(key)) add('duplicate_account', { name })
    keys.add(key)
    if (!ctx.currencies.includes(a.currency)) add('unknown_currency', { name, currency: a.currency })
    // an account recorded without an owner is still continued as it is
    if (!a.member && !existing.has(key)) add('owner_required', { name })
    if (a.member && !ctx.members.includes(a.member)) add('unknown_member', { name, member: a.member })
    const known = existing.get(key)
    if (!known) newAccounts++
    else if (known.class !== a.class || known.currency !== a.currency) add('account_mismatch', { name })
  })

  // the values
  const balances: AssetInput[] = []
  const closures: HistoryPlan['closures'] = []
  // cells has one entry per row, as months does: every cell index is a month index
  const monthAt = (j: number) => months[j]!
  input.accounts.forEach((a, i) => {
    const name = a.name.trim()
    const cells = rows.map(r => r.values[i])
    const bad = cells.findIndex(v => v !== null && !Number.isFinite(v))
    if (bad >= 0) { add('bad_value', { name, month: monthAt(bad) }); return }
    const first = cells.findIndex(v => v !== null)
    if (first < 0) { add('no_values', { name }); return }
    const lastValue = cells.length - 1 - [...cells].reverse().findIndex(v => v !== null)
    const blank = cells.findIndex((v, j) => j > first && j < lastValue && v === null)
    if (blank >= 0) { add('blank_inside', { name, month: monthAt(blank) }); return }
    const continues = existing.has(accountKey(name, a.member))
    // an account the later history has must reach the end of the import, or the month before the history is partial
    if (continues && lastValue < cells.length - 1) { add('blank_inside', { name, month: monthAt(lastValue + 1) }); return }
    // a new account ends at its last balance, unless it is open at the end of an import with no history after it (the wizard asks for it next)
    if (!continues && (lastValue < cells.length - 1 || firstClosed !== null)) closures.push({ name, member: a.member, closedMonth: monthAt(lastValue) })
    for (let j = first; j <= lastValue; j++) {
      balances.push({ date: monthEnd(monthAt(j)), class: a.class, name, value: cells[j]!, currency: a.currency, member: a.member || null })
    }
  })
  const { cashflow, lines } = input.flows ? planFlows(input, input.flows, ctx, new Set(balances.map(b => `${monthOf(b.date)}|${accountKey(b.name, b.member)}`)), add) : { cashflow: [], lines: [] }
  const paid = new Set<string>()
  const loanPayments = (input.loans ?? []).flatMap((p): LoanPaymentInput[] => {
    const loan = ctx.loans.find(l => l.name === p.name)
    const key = `${p.month}|${p.name}`
    if (!loan || !input.flows || !months.includes(p.month) || !(p.amount > 0) || !Number.isFinite(p.amount) || paid.has(key)) { add('unknown_loan', { name: p.name }); return [] }
    paid.add(key)
    return [{ date: `${p.month}-01`, loan_name: p.name, amount: p.amount, currency: loan.currency }]
  })
  return problems.length ? empty() : { months, balances, closures, cashflow, lines, loanPayments, newAccounts, problems }
}

/** Every balance has its income and expenses, or the month would read as partial; lines by category stay within them. */
function planFlows(input: HistoryInput, flows: HistoryFlow[], ctx: HistoryContext, balances: Set<string>, add: (code: HistoryProblemCode, params?: HistoryProblem['params']) => void) {
  const cashflow: CashflowInput[] = []
  const lines: MonthLines[] = []
  const missing = new Set(balances)
  for (const f of flows) {
    const account = input.accounts[f.account]
    const name = account?.name.trim() ?? ''
    const amounts = [f.active, f.passive, f.expense, ...f.items.map(i => i.amount)]
    const known = f.items.every(i => ctx.categories.some(c => c.id === i.categoryId && c.kind !== 'loan_payment')) && new Set(f.items.map(i => i.categoryId)).size === f.items.length
    if (!account || !missing.delete(`${f.month}|${accountKey(name, account.member)}`) || !known || !amounts.every(v => Number.isFinite(v) && v >= 0)
      || allocationExcess(f.items, ctx.categories, f).length) { add('bad_flows', { name, month: f.month }); continue }
    cashflow.push({ date: `${f.month}-01`, bank: name, member: account.member, active_income: f.active, passive_income: f.passive, expense: f.expense, currency: account.currency })
    if (f.items.length) lines.push({ month: f.month, bank: name, member: account.member, items: f.items })
  }
  const [first] = missing
  if (first !== undefined) add('bad_flows', { name: input.accounts.find(a => first.endsWith(accountKey(a.name.trim(), a.member)))?.name ?? '', month: first.slice(0, 7) })
  return { cashflow, lines }
}
