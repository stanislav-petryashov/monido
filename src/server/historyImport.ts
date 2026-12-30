// A history import on SQLite: a dry run that writes nothing, the import in one batch (balances, closures, the closed
// months, one journal entry), and removing every imported month together. The plan itself is pure (src/domain/historyImport.ts).
import type { Database, PreparedStatement } from './db'
import { allRows, categoryRow, IMPORT_CLOSER, loadAssets, loadCashflow, loadClosedMonths, loadLoanPayments, loadLoans } from './data'
import { InputError, type Actor } from './http'
import { commitMutation } from './mutations'
import { advanceDraftRevision } from './draftRevision'
import { CHANGE_LOG_INSERT, insertStatement, logStatement, nextRowid, tableColumns } from './rows'
import { planHistoryImport, type HistoryAccount, type HistoryInput, type HistoryPlan } from '../domain/historyImport'
import { monthOf } from '../domain/dates'
import { ownerOptions } from '../domain/names'
import { buildMonthLines } from '../modules/monthLines'
import { removalStatements } from './monthClose'
import { linksStatement } from './statementLinks'

/** The body as the client sends it, checked for shape only: the plan says what is wrong with the values */
function parseInput(body: unknown): HistoryInput {
  const b = body as { accounts?: unknown; months?: unknown; flows?: unknown; loans?: unknown } | null
  if (!b || !Array.isArray(b.accounts) || !Array.isArray(b.months)) throw new InputError('invalid_json', 400)
  const text = (v: unknown) => (typeof v === 'string' ? v : '')
  const accounts: HistoryAccount[] = b.accounts.map(a => {
    const x = (a ?? {}) as Record<string, unknown>
    return { name: text(x.name), member: text(x.member), class: text(x.class), currency: text(x.currency) }
  })
  const months = b.months.map(m => {
    const x = (m ?? {}) as Record<string, unknown>
    const values = Array.isArray(x.values) ? x.values.map(v => (v === null ? null : typeof v === 'number' ? v : Number.NaN)) : []
    return { month: text(x.month), values }
  })
  if (b.flows === undefined) return { accounts, months }
  const list = (v: unknown) => {
    if (v === undefined) return []
    if (!Array.isArray(v)) throw new InputError('invalid_json')
    return v.map(x => (x ?? {}) as Record<string, unknown>)
  }
  const number = (v: unknown) => (typeof v === 'number' ? v : Number.NaN)
  return {
    accounts, months,
    flows: list(b.flows).map(f => ({
      account: number(f.account), month: text(f.month), active: number(f.active), passive: number(f.passive), expense: number(f.expense),
      items: list(f.items).map(i => ({ categoryId: number(i.categoryId), amount: number(i.amount) })),
    })),
    loans: list(b.loans).map(l => ({ month: text(l.month), name: text(l.name), amount: number(l.amount) })),
  }
}

async function planFor(db: Database, body: unknown, now: Date): Promise<HistoryPlan> {
  const input = parseInput(body)
  const [closed, assets, loans, currencies, members, categories] = await Promise.all([
    loadClosedMonths(db), loadAssets(db), loadLoans(db), allRows(db, 'SELECT code FROM currencies'), allRows(db, 'SELECT name FROM members'),
    allRows(db, 'SELECT id, name, kind, flow, one_off FROM spending_categories'),
  ])
  // the latest balance names an account's class and currency
  assets.sort((a, b) => a.date.localeCompare(b.date))
  return planHistoryImport(input, {
    closedMonths: closed.map(c => c.month),
    accounts: assets.map(a => ({ name: a.name, member: a.member ?? '', class: a.class, currency: a.currency })),
    currencies: currencies.map(r => String(r.code)),
    members: ownerOptions(members.map(r => String(r.name))),
    categories: categories.map(categoryRow),
    loans: loans.map(l => ({ name: l.name, currency: l.currency })),
    today: now,
  })
}

/** What the import would write, without writing: the months, the counts and the problems */
export async function previewHistoryImport(db: Database, body: unknown, now = new Date()) {
  const plan = await planFor(db, body, now)
  return { months: plan.months, balances: plan.balances.length, closures: plan.closures.length, newAccounts: plan.newAccounts, problems: plan.problems }
}

export async function importHistory(db: Database, body: unknown, actor: Actor, now = new Date()) {
  return commitMutation(db, async () => {
    const plan = await planFor(db, body, now)
    if (plan.problems.length) throw new InputError('history_has_problems', 422, { count: plan.problems.length })
    const months = new Set(plan.months)
    // rows typed for those months outside the wizard were never on the dashboard: replaced, each deletion journaled
    const stray = (await loadAssets(db)).filter(a => months.has(monthOf(a.date)))
    const [columns, firstRowid] = await Promise.all([tableColumns(db, 'assets'), nextRowid(db, 'assets')])
    const ts = now.toISOString()
    const first = plan.months[0], last = plan.months[plan.months.length - 1]
    // balances alone leave income and expenses already kept for these months as they are; statements replace them
    const withFlows = plan.cashflow.length > 0
    const [flowColumns, loanColumns, flowId, loanId] = await Promise.all([
      tableColumns(db, 'monthly_cashflow'), tableColumns(db, 'loan_payments'), nextRowid(db, 'monthly_cashflow'), nextRowid(db, 'loan_payments'),
    ])
    const statements: PreparedStatement[] = [
      ...(withFlows ? [
        ...await buildFlowRemoval(db, actor, months, ts),
        ...plan.cashflow.map((r, i) => insertStatement(db, 'monthly_cashflow', flowColumns, { ...r }, flowId + i)),
        ...plan.loanPayments.map((r, i) => insertStatement(db, 'loan_payments', loanColumns, { ...r }, loanId + i)),
        ...await buildMonthLines(db, actor, months, plan.lines, ts),
      ] : []),
      ...await linksStatement(db, (body as { links?: unknown }).links),
      ...stray.flatMap(({ rowid, ...before }) => [
        db.prepare('DELETE FROM assets WHERE rowid = ?').bind(rowid),
        logStatement(db, actor, { table: 'assets', rowid, op: 'delete', before, afterColumns: null, ts }),
      ]),
      ...plan.balances.map((b, i) => insertStatement(db, 'assets', columns, { ...b }, firstRowid + i)),
      ...plan.closures.map(c => db.prepare('INSERT OR IGNORE INTO account_closings (name, member, closed_month) VALUES (?, ?, ?)').bind(c.name, c.member, c.closedMonth)),
      // a plain insert: a month closed meanwhile hits the key and rolls the whole batch back
      ...plan.months.map(m => db.prepare('INSERT INTO closed_months (month, closed_at, closed_by) VALUES (?, ?, ?)').bind(m, ts, IMPORT_CLOSER)),
      ...plan.months.flatMap(m => [db.prepare('DELETE FROM month_drafts WHERE month = ?').bind(m), advanceDraftRevision(db, m)]),
      // one journal entry for the whole import, like a restore: its rows are removed together, not reverted one by one
      db.prepare(`${CHANGE_LOG_INSERT} VALUES (?, ?, ?, 'assets', 0, 'history_import', NULL, ?, NULL)`)
        .bind(ts, actor.name, actor.source, JSON.stringify({ first, last, balances: plan.balances.length })),
    ]
    return { statements, result: { months: plan.months, balances: plan.balances.length } }
  }, 'data_conflict')
}

/** Deletes the income, expenses and loan payments of the months, each row journaled */
async function buildFlowRemoval(db: Database, actor: Actor, months: ReadonlySet<string>, ts: string): Promise<PreparedStatement[]> {
  const [flows, loans] = await Promise.all([loadCashflow(db), loadLoanPayments(db)])
  return [
    ...removalStatements(db, actor, 'monthly_cashflow', flows.filter(r => months.has(monthOf(r.date))), ts),
    ...removalStatements(db, actor, 'loan_payments', loans.filter(r => months.has(monthOf(r.date))), ts),
  ]
}

/** Removes every month the imports closed: balances, income, expenses, loan payments, closures and the closed marks */
export async function removeImportedHistory(db: Database, actor: Actor, now = new Date()) {
  return commitMutation(db, async () => {
    const months = (await loadClosedMonths(db)).filter(c => c.source === 'import').map(c => c.month).sort()
    if (!months.length) throw new InputError('no_imported_history', 409)
    const first = months[0], last = months[months.length - 1]
    const imported = new Set(months)
    const balances = (await loadAssets(db)).filter(a => imported.has(monthOf(a.date)))
    const ts = now.toISOString()
    const statements: PreparedStatement[] = [
      ...await buildFlowRemoval(db, actor, imported, ts),
      ...await buildMonthLines(db, actor, imported, [], ts),
      ...removalStatements(db, actor, 'assets', balances, ts),
      ...months.map(m => db.prepare('DELETE FROM account_closings WHERE closed_month = ?').bind(m)),
      db.prepare('DELETE FROM closed_months WHERE closed_by = ?').bind(IMPORT_CLOSER),
      db.prepare(`${CHANGE_LOG_INSERT} VALUES (?, ?, ?, 'assets', 0, 'history_remove', NULL, ?, NULL)`)
        .bind(ts, actor.name, actor.source, JSON.stringify({ first, last, balances: balances.length })),
    ]
    return { statements, result: { months, balances: balances.length } }
  }, 'data_conflict')
}
