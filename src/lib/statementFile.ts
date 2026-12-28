// Reads a bank's statement of operations (CSV) into the month's income and expenses. Everything happens in the browser: the
// file is never sent, only the totals the person confirms go into the month's draft (src/pages/admin/StatementDialog.tsx).
import { round2 } from '../domain/fx'
import { cleanNumber, dayFirstOf, detectDecimal, monthOfText, splitRows, toNumber, type DecimalMark } from './historySheet'

export interface StatementTable { header: string[]; rows: string[][] }

/** Which column holds what; -1: the file has none */
export interface StatementColumns {
  date: number
  /** Every amount or, with `expense` set, the money in */
  amount: number
  /** The money out, in a file that keeps it in a column of its own */
  expense: number
  /** A column that says in words whether an operation is an expense, and the word that does */
  type: number
  typeExpense: string
  /** What a minus means when neither column above decides; null: no amount has one, so the person says what the amounts are */
  minus: 'expense' | 'income' | null
  text: number
  category: number
}

/** Words banks use in headers and values, from the locale files: each a comma-separated list */
export interface StatementWords { amount: string; expense: string; text: string; category: string; ownTransfer: string; failed: string }

/** Why an operation is left out unless the person says otherwise */
export type SkipReason = 'ownTransfer' | 'loan' | 'failed'

export interface Operation {
  id: number
  date: string
  /** YYYY-MM-DD */
  day: string
  text: string
  category: string
  /** Above zero: income */
  amount: number
  skip: SkipReason | null
}

export interface StatementOperations {
  operations: Operation[]
  /** Operations of other months */
  otherMonths: number
  /** Operations in another currency: their amounts cannot be added up with the account's */
  otherCurrency: number
  /** Rows whose date or amount could not be read */
  unread: number
  decimal: DecimalMark | 'ambiguous'
}

/** One shape for dates the history import does not know: a two-digit year is this century's, a dash between day and month is a slash */
const fullDate = (cell: string) => cell.replace(/^(\d{1,2})([./-])(\d{1,2})\2(\d{4}|\d{2})(?!\d)/, (_, a: string, mark: string, b: string, year: string) =>
  [a, b, year.length === 2 ? `20${year}` : year].join(mark === '.' ? '.' : '/'))
const monthOfCell = (cell: string, dayFirst: boolean) => monthOfText(fullDate(cell), dayFirst)
/** The whole date; the month's first day when the cell names no day */
function dayOfCell(cell: string, dayFirst: boolean, month: string): string {
  const text = fullDate(cell)
  const parts = /^(\d{1,2})([./-])(\d{1,2})\2\d{4}/.exec(text)
  const day = parts ? parts[parts[2] === '.' || dayFirst ? 1 : 3] : /^\d{4}[-/.]\d{1,2}[-/.](\d{1,2})/.exec(text)?.[1]
  return `${month}-${(day ?? '1').padStart(2, '0')}`
}
/** In either order: 10/20/2026 is a date too, and the order is settled by the whole column */
const isDate = (cell: string) => /\d.*[./-].*[./-]\d/.test(cell) && (monthOfCell(cell, true) ?? monthOfCell(cell, false)) !== null
const numberOf = (cell: string) => cleanNumber(cell.replace(/^\s*\+/, ''))
const isNumber = (cell: string) => numberOf(cell) !== null
const CURRENCIES = new Set([...Intl.supportedValuesOf('currency'), 'RUR'])
const currencyOf = (cell: string) => (cell === 'RUR' ? 'RUB' : cell)
const has = (cell: string, words: string) => words.split(',').some(w => w.trim() !== '' && cell.toLowerCase().includes(w.trim().toLowerCase()))

/**
 * The operations of the file: from the first row with a date and a number on, every row with a date, so one whose amount cannot
 * be read is still counted as such. The row before the first is the header; what a bank writes above it and the totals below are left out. Null: no such rows, so this is no statement.
 */
export function readStatementTable(text: string): StatementTable | null {
  const operation = (r: string[]) => r.some(isDate) && r.some(c => !isDate(c) && isNumber(c))
  const parsed = ['\t', ';', ','].map(d => splitRows(text.replace(/^\uFEFF/, ''), d))
  const width = (rows: string[][]) => rows.find(operation)?.length ?? 0
  const all = parsed.reduce((best, rows) => {
    const [a, b] = [rows, best].map(x => x.filter(operation).length)
    return a > b || (a === b && width(rows) > width(best)) ? rows : best
  })
  const first = all.findIndex(operation)
  if (first < 0) return null
  const rows = all.slice(first).filter(r => r.some(isDate) && r.filter(c => c !== '').length > 1)
  const above = first > 0 ? all[first - 1] : []
  return { header: rows[0].map((_, i) => above[i] || `${i + 1}`), rows }
}

const cellsOf = (table: StatementTable, column: number) => (column < 0 ? [] : table.rows.map(r => r[column] ?? '').filter(c => c !== ''))
export const valuesOf = (table: StatementTable, column: number) => [...new Set(cellsOf(table, column))]

/** A minus somewhere among the amounts: without one the file does not say by itself what is an expense */
export const hasMinus = (table: StatementTable, column: number) => cellsOf(table, column).some(c => numberOf(c)?.startsWith('-'))

/** The column beside an amount that holds nothing but currency codes; -1: none */
function currencyColumn(table: StatementTable, amount: number): number {
  return [amount + 1, amount - 1].find(i => {
    const cells = cellsOf(table, i)
    return cells.every(c => /^[A-Z]{3}$/.test(c)) && cells.some(c => CURRENCIES.has(c))
  }) ?? -1
}

/** The one currency the file names beside its amounts; null: it names none, or several */
export function currencyOfTable(table: StatementTable, columns: StatementColumns): string | null {
  const codes = new Set(cellsOf(table, currencyColumn(table, columns.amount)).map(currencyOf))
  return codes.size === 1 ? [...codes][0] ?? null : null
}

/** The likeliest columns by their cells and by the words of the header; the person sees and corrects them */
export function guessColumns(table: StatementTable, currency: string, words: StatementWords): StatementColumns {
  const { header } = table
  const all = header.map((_, i) => i)
  const cells = all.map(i => cellsOf(table, i))
  // most cells, not all: one unreadable cell does not hide its column
  const mostly = (i: number, test: (cell: string) => boolean) => cells[i].length > 0 && cells[i].filter(test).length * 2 >= cells[i].length
  const dates = all.filter(i => mostly(i, isDate))
  const numbers = all.filter(i => !dates.includes(i) && mostly(i, isNumber))
  // money in and money out side by side: every row fills one of the two
  const filled = (row: string[], i: number) => (row[i] ?? '') !== '' && !/^-?0*[.,]?0*$/.test(row[i])
  const pair = numbers.flatMap(a => numbers.filter(b => b > a && filled(table.rows[0], a) !== filled(table.rows[0], b) &&
    table.rows.every(r => filled(r, a) !== filled(r, b)) && table.rows.some(r => filled(r, a)) && table.rows.some(r => filled(r, b))).map(b => [a, b]))
    .find(([a, b]) => has(header[a], words.expense) !== has(header[b], words.expense))
  const score = (i: number) => {
    const beside = currencyColumn(table, i)
    return (has(header[i], words.amount) ? 4 : 0) + (hasMinus(table, i) ? 2 : 0) + (cells[i].some(c => /[.,]\d{2}$/.test(c)) ? 1 : 0) +
      (beside < 0 ? 0 : cells[beside].every(c => currencyOf(c) === currency) ? 3 : 1)
  }
  const expense = pair ? pair.find(i => has(header[i], words.expense))! : -1
  const amount = pair ? pair.find(i => i !== expense)! : numbers.reduce((best, i) => (best < 0 || score(i) > score(best) ? i : best), -1)
  const texts = all.filter(i => cells[i].length > 0 && !dates.includes(i) && !numbers.includes(i))
  const signed = hasMinus(table, amount)
  const type = pair || signed ? -1 : texts.find(i => cells[i].length === table.rows.length && valuesOf(table, i).length <= 4 && valuesOf(table, i).some(v => has(v, words.expense))) ?? -1
  const category = texts.find(i => has(header[i], words.category)) ?? -1
  const length = (i: number) => cells[i].reduce((sum, c) => sum + c.length, 0)
  const text = texts.find(i => has(header[i], words.text)) ?? texts.filter(i => i !== category && i !== type).reduce((best, i) => (best < 0 || length(i) > length(best) ? i : best), -1)
  return {
    date: dates[0] ?? -1, amount, expense, type,
    typeExpense: valuesOf(table, type).find(v => has(v, words.expense)) ?? '',
    minus: signed ? 'expense' : null, text, category,
  }
}

/** Whether the columns say enough to tell income from expenses */
export const columnsReady = (c: StatementColumns) => c.date >= 0 && c.amount >= 0 && (c.expense >= 0 || (c.type >= 0 ? c.typeExpense !== '' : c.minus !== null))

/**
 * The operations of the month (null: of every month) with their sign settled. A transfer between own accounts, a declined operation and a payment equal
 * to one of the family's loan payments of the month (Monido keeps those apart) come marked to be left out.
 */
export function readOperations(table: StatementTable, columns: StatementColumns, options: {
  month: string | null; currency: string; loanPayments: number[]; words: StatementWords; decimal?: DecimalMark
}): StatementOperations {
  const { month, currency, words } = options
  const cell = (row: string[], i: number) => (i < 0 ? '' : row[i] ?? '')
  const amounts = [columns.amount, columns.expense].flatMap(i => cellsOf(table, i)).flatMap(c => numberOf(c) ?? [])
  const decimal = options.decimal ?? detectDecimal(amounts) ?? '.'
  const dayFirst = dayFirstOf(cellsOf(table, columns.date).map(fullDate))
  const beside = currencyColumn(table, columns.amount)
  const result: StatementOperations = { operations: [], otherMonths: 0, otherCurrency: 0, unread: 0, decimal }
  if (decimal === 'ambiguous') return result
  const number = (text: string) => {
    const clean = numberOf(text)
    return clean === null ? null : toNumber(clean, decimal)
  }
  const loans = [...options.loanPayments]
  table.rows.forEach((row, id) => {
    const rowMonth = monthOfCell(cell(row, columns.date), dayFirst)
    if (rowMonth === null) { result.unread++; return }
    if (month !== null && rowMonth !== month) { result.otherMonths++; return }
    const [main, out] = [cell(row, columns.amount), cell(row, columns.expense)]
    const [value, outValue] = [main === '' ? 0 : number(main), out === '' ? 0 : number(out)]
    if (value === null || outValue === null || (main === '' && out === '')) { result.unread++; return }
    const amount = round2(columns.expense >= 0 ? Math.abs(value) - Math.abs(outValue)
      : columns.type >= 0 ? (cell(row, columns.type) === columns.typeExpense ? -Math.abs(value) : Math.abs(value))
        : columns.minus === 'income' ? -value : value)
    if (amount === 0) return
    const code = cell(row, beside)
    if (code !== '' && currencyOf(code) !== currency) { result.otherCurrency++; return }
    const [text, category] = [cell(row, columns.text), cell(row, columns.category)]
    let skip: SkipReason | null = row.some((c, i) => i !== columns.text && has(c, words.failed)) ? 'failed' : has(`${text} ${category}`, words.ownTransfer) ? 'ownTransfer' : null
    if (skip === null) {
      const loan = loans.findIndex(l => l > 0 && Math.abs(l + amount) < 0.005)
      // one loan payment explains one operation
      if (loan >= 0) { loans.splice(loan, 1); skip = 'loan' }
    }
    result.operations.push({ id, date: cell(row, columns.date), day: dayOfCell(cell(row, columns.date), dayFirst, rowMonth), text, category, amount, skip })
  })
  return result
}

/** A statement's text: UTF-8, else the old Windows encoding banks still export in (`fallback`) */
export function decodeStatement(bytes: ArrayBuffer, fallback: string): string {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { return new TextDecoder(fallback).decode(bytes) }
}
