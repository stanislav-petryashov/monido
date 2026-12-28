import type { HistoryAccount } from '../../domain/historyImport'
import type { DecimalMark } from '../../lib/historySheet'
import { currencyOfTable, type StatementColumns, type StatementOperations, type StatementTable } from '../../lib/statementFile'
import type { Span } from '../../lib/statementImport'

/** A chosen file with what the person said about it */
export interface AccountFile {
  id: number
  fileName: string
  /** null: no operations were found in it */
  table: StatementTable | null
  columns: StatementColumns | null
  decimal: DecimalMark | undefined
  /** The index of the recorded account; -1: a new one, described by the fields below */
  account: number
  name: string
  member: string
  class: HistoryAccount['class']
  /** The balance after the last operation, as typed */
  closing: string
}

/** A file with what follows from it */
export interface LoadedFile {
  file: AccountFile
  account: HistoryAccount
  currency: string
  read: StatementOperations | null
  span: Span | null
  /** The balance of a closed month the past is counted from; null: the person types the latest one */
  joined: { month: string; value: number } | null
  closing: number | null
}

/** The currency the file names, when the project has it; else the family's */
export function currencyOfFile(f: AccountFile, currencies: string[], fallback: string): string {
  const named = f.table && f.columns ? currencyOfTable(f.table, f.columns) : null
  return named !== null && currencies.includes(named) ? named : fallback
}
