// What a history import from statements writes into a module's own table: the accounts' lines by category (the cashflow
// module's flow_lines). Server only, kept apart from SERVER_MODULES like closeChecks.ts.
import type { MonthLines } from '../domain/historyImport'
import type { Database, PreparedStatement } from '../server/db'
import type { Actor } from '../server/http'
import { replaceCashflowLines } from './cashflow/monthLines'

/** Replaces every line of the months with `lines`, for the caller's batch; no lines: the months are cleared. */
export type ReplaceMonthLines = (db: Database, actor: Actor, months: ReadonlySet<string>, lines: MonthLines[], ts: string) => Promise<PreparedStatement[]>

export const buildMonthLines: ReplaceMonthLines = replaceCashflowLines
