// The Cash flow module's check of rows-API writes to its tables (registered in ../rowChecks.ts). Server only. Imports
// the domain, the Database type and ./allocation.ts only: ./spending.ts imports server/rows.ts, the caller (a cycle).
import { allocationExcess } from '../../domain/spending'
import type { CategoryFlow } from '../../domain/types'
import type { Database } from '../../server/db'
import { InputError } from '../../server/http'
import type { RowCheck } from '../rowChecks'
import { linesOfMonth } from './allocation'

const totalOf = (v: unknown): number | null => (v === undefined || v === null || v === '' ? null : Number(v))

/** A category line put back from the journal, with the account's other lines of the month, stays within the account's total: 409 lines_exceed_total. */
async function checkRevertedLine(db: Database, row: Readonly<Record<string, unknown>>): Promise<void> {
  const [month, bank, member, categoryId] = [String(row.date).slice(0, 7), String(row.bank), String(row.member ?? ''), Number(row.category_id)]
  const total = await db.prepare("SELECT active_income, passive_income, expense FROM monthly_cashflow WHERE date = ? AND bank = ? AND COALESCE(member, '') = ?").bind(row.date, bank, member).first()
  const category = await db.prepare('SELECT flow FROM spending_categories WHERE id = ?').bind(categoryId).first<{ flow: CategoryFlow }>()
  if (!total || !category) return
  const others = (await linesOfMonth(db, month)).filter(l => l.bank === bank && l.member === member && l.categoryId !== categoryId && l.category.flow === category.flow)
  const restored = { id: categoryId, name: '', kind: 'optional' as const, flow: category.flow, oneOff: false }
  const [excess] = allocationExcess([...others, { categoryId, amount: Number(row.amount) }], [...others.map(l => l.category), restored], {
    active: totalOf(total.active_income), passive: totalOf(total.passive_income), expense: totalOf(total.expense),
  })
  if (excess) throw new InputError('lines_exceed_total', 409, { ...excess })
}

/**
 * A monthly_cashflow row may not drop a total below the lines that allocate it: 409 lines_exceed_total { flow, lines,
 * total }. The lines are looked up under the key the row will have; a bank or member change is not refused (the
 * account operation validates destination totals before composing row and line moves in the same transaction).
 */
export const checkCashflowRow: RowCheck = async (table, { row }, { db, revert }) => {
  if (table === 'flow_lines' && revert) return checkRevertedLine(db, row)
  if (table !== 'monthly_cashflow' || typeof row.date !== 'string') return
  const lines = (await linesOfMonth(db, row.date.slice(0, 7))).filter(l => l.bank === String(row.bank ?? '') && l.member === String(row.member ?? ''))
  if (!lines.length) return
  const [excess] = allocationExcess(lines, lines.map(l => l.category), {
    active: totalOf(row.active_income), passive: totalOf(row.passive_income), expense: totalOf(row.expense),
  })
  if (excess) throw new InputError('lines_exceed_total', 409, { ...excess })
}
