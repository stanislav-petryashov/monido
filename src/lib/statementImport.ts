// Several bank statements turned into past months: which operations are loan payments or transfers between the family's own
// accounts, the category of the rest, what is still worth asking, and the balances counted back from the latest one.
// Pure; the files are read by statementFile.ts and the page is src/pages/settings/StatementsImport.tsx.
import type { StatementContext, StatementLinks } from '../domain/api'
import { monthEnd, shiftMonth } from '../domain/dates'
import { round2 } from '../domain/fx'
import type { HistoryFlow, HistoryLine } from '../domain/historyImport'
import { directionOf, type SpendingCategory } from '../domain/types'
import type { Operation } from './statementFile'

/** Where money goes: a category's id, NONE: counted without a category, OWN: neither income nor expense, `loan:<name>`: that loan's payment */
export type Choice = string
export const NONE: Choice = ''
export const OWN: Choice = 'own'
const LOAN = 'loan:'
export const loanChoice = (name: string): Choice => `${LOAN}${name}`

export interface Entry {
  file: number
  currency: string
  day: string
  month: string
  text: string
  category: string
  amount: number
  /** Settled without asking; an own transfer (OWN) can still be changed in its group; null: the group's choice decides */
  fixed: Choice | null
}

/** The scheduled payments, the known answers and the words a bank uses, from the locale files */
export interface GroupContext {
  categories: SpendingCategory[]
  links: StatementLinks
  loans: StatementContext['loans']
  words: { transfer: string; cash: string }
  /** What a unit of a currency is worth in the family's: amounts of several currencies are ranked together */
  rates: Record<string, number>
  /** The bank's names of a standard category (comma-separated) and the family's category for it */
  standard: { names: string; categoryId: number }[]
}

export interface Group {
  /** `USD|out|c|groceries`, `USD|in|p|robin q.`: also the key its answer is remembered by */
  key: string
  name: string
  income: boolean
  cash: boolean
  currency: string
  rate: number
  entries: Entry[]
  /** The choice while the person has not said otherwise */
  initial: Choice
  /** `initial` comes from the category's name or an earlier answer: nothing to ask */
  known: boolean
}

const PAIR_DAYS = 3
const cents = (v: number) => Math.round(v * 100)
const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
const list = (s: string) => s.split(',').map(norm).filter(Boolean)
const has = (text: string, words: string) => list(words).some(w => norm(text).includes(w))
const dayNumber = (day: string) => Date.parse(day) / 86_400_000

/**
 * The files' operations with loan payments and own transfers settled. A declined operation moved no money and is dropped.
 * A transfer is a pair: the same amount out of one account and into another within three days. A loan payment
 * equals the month's scheduled one; each schedule line explains one operation.
 */
export function planEntries(files: { operations: Operation[]; currency: string }[], loans: StatementContext['loans']): Entry[] {
  const entries: Entry[] = files.flatMap((f, file) => f.operations.filter(o => o.skip !== 'failed').map(o => (
    { file, currency: f.currency, day: o.day, month: o.day.slice(0, 7), text: o.text, category: o.category, amount: o.amount, fixed: o.skip === 'ownTransfer' ? OWN : null })))
  const arrivals = new Map<string, Entry[]>()
  for (const e of entries) if (e.amount > 0) {
    const key = `${e.currency}|${cents(e.amount)}`
    arrivals.set(key, [...arrivals.get(key) ?? [], e])
  }
  const paired = new Set<Entry>()
  for (const e of entries) {
    if (e.amount >= 0) continue
    const gap = (x: Entry) => Math.abs(dayNumber(x.day) - dayNumber(e.day))
    const [match] = (arrivals.get(`${e.currency}|${cents(-e.amount)}`) ?? [])
      .filter(x => x.file !== e.file && !paired.has(x) && gap(x) <= PAIR_DAYS).sort((a, b) => gap(a) - gap(b))
    if (match) for (const x of [e, match]) { x.fixed = OWN; paired.add(x) }
  }
  for (const l of loans) {
    if (!(l.amount > 0)) continue
    const e = entries.find(x => x.fixed === null && x.month === l.month && x.currency === l.currency && cents(x.amount) === -cents(l.amount))
    if (e) e.fixed = loanChoice(l.name)
  }
  return entries
}

/**
 * The operations left to a choice, by the bank's category; transfers, and every operation of a file without categories, by
 * payee, since only the person knows what a payment to someone was for. Own transfers are groups apart, settled as such:
 * two unrelated operations may look like a pair, and the person can say so.
 */
export function groupEntries(entries: Entry[], ctx: GroupContext): Group[] {
  const groups = new Map<string, Group>()
  for (const e of entries) {
    if (e.fixed !== null && e.fixed !== OWN) continue
    const own = e.fixed === OWN
    const income = e.amount > 0
    const cash = !own && income && has(`${e.category} ${e.text}`, ctx.words.cash)
    const byPayee = own || !cash && (e.category === '' || has(e.category, ctx.words.transfer))
    const name = byPayee ? e.text : e.category || e.text
    const key = `${e.currency}|${income ? 'in' : 'out'}|${byPayee ? 'p' : 'c'}|${norm(name)}${own ? '|own' : ''}`
    const group = groups.get(key)
    if (group) { group.entries.push(e); continue }
    const found = known(key, byPayee ? null : name, income, e.currency, ctx)
    groups.set(key, { key, name, income, cash, currency: e.currency, rate: ctx.rates[e.currency] ?? 1, entries: [e], initial: found ?? (own || cash ? OWN : NONE), known: own || found !== null })
  }
  return [...groups.values()]
}

/** The earlier answer, else the category named like the bank's; money back into an expense category is a refund */
function known(key: string, category: string | null, income: boolean, currency: string, ctx: GroupContext): Choice | null {
  const link = ctx.links[key]
  if (typeof link === 'number' && ctx.categories.some(c => c.id === link && c.kind !== 'loan_payment')) return String(link)
  if (link === OWN || link === NONE || (typeof link === 'string' && ctx.loans.some(l => l.currency === currency && loanChoice(l.name) === link))) return link
  if (category === null) return null
  const open = ctx.categories.filter(c => c.kind !== 'loan_payment')
  // a bank's name may hold a comma itself ("Phone, internet"), so the list is searched as text
  const same = open.filter(c => norm(c.name) === norm(category))
  const standard = ctx.standard.filter(s => `, ${norm(s.names)},`.includes(`, ${norm(category)},`)).flatMap(s => open.filter(c => c.id === s.categoryId))
  const matches = [...same, ...standard]
  const found = matches.find(c => (directionOf(c.flow) === 'income') === income) ?? (income ? matches[0] : undefined)
  return found ? String(found.id) : null
}

export type Choices = Readonly<Record<string, Choice>>
export const choiceOf = (g: Group, choices: Choices): Choice => choices[g.key] ?? g.initial
export const sumOf = (entries: Entry[]) => round2(entries.reduce((s, e) => s + Math.abs(e.amount), 0))
const within = (g: Group, months: ReadonlySet<string>) => sumOf(g.entries.filter(e => months.has(e.month))) * g.rate

/** The share of the months' expenses that has a category, 0–1; loan payments and own transfers are not expenses here */
export function placedShare(groups: Group[], choices: Choices, months: ReadonlySet<string>): number {
  let total = 0, placed = 0
  for (const g of groups) {
    const choice = choiceOf(g, choices)
    if (g.income || choice === OWN || choice.startsWith(LOAN)) continue
    const sum = within(g, months)
    total += sum
    if (choice !== NONE) placed += sum
  }
  return total === 0 ? 1 : placed / total
}

const ENOUGH = 0.9
const MAX_QUESTIONS = 10
/** An income below this share of all income is not worth a question */
const SMALL_INCOME = 0.05

/**
 * What to ask, the largest amount first: expenses until nine tenths of the money has a category, and incomes large
 * enough to matter. The rest stays without a category and is still counted.
 */
export function questionsFor(groups: Group[], choices: Choices, months: ReadonlySet<string>): Group[] {
  const open = groups.filter(g => !g.known && !(g.key in choices)).map(g => ({ g, sum: within(g, months) })).filter(x => x.sum > 0).sort((a, b) => b.sum - a.sum)
  const income = groups.filter(g => g.income).reduce((s, g) => s + within(g, months), 0)
  const answered: Record<string, Choice> = { ...choices }
  const asked: Group[] = []
  for (const { g, sum } of open) {
    if (asked.length === MAX_QUESTIONS) break
    if (g.income ? sum < income * SMALL_INCOME : placedShare(groups, answered, months) >= ENOUGH) continue
    // any category would do: only the share matters here
    if (!g.income) answered[g.key] = '0'
    asked.push(g)
  }
  return asked
}

export interface Totals { flows: HistoryFlow[]; loans: { month: string; name: string; amount: number }[] }

/**
 * Income and expenses per account and month, zero where nothing moved. A refund lowers its category; more returned than
 * spent in the month is income. `account` is the file's index.
 */
export function totalsOf(entries: Entry[], groups: Group[], choices: Choices, categories: SpendingCategory[], open: { account: number; month: string }[]): Totals {
  const byEntry = new Map(groups.flatMap(g => g.entries.map(e => [e, choiceOf(g, choices)] as const)))
  const loans = new Map<string, { month: string; name: string; amount: number }>()
  const months = new Set(open.map(o => o.month))
  const cells = new Map(open.map(o => [`${o.account}|${o.month}`, { active: 0, passive: 0, expense: 0, lines: new Map<number, number>() }]))
  for (const e of entries) {
    const choice = byEntry.get(e) ?? e.fixed ?? NONE
    if (choice === OWN || !months.has(e.month)) continue
    if (choice.startsWith(LOAN)) {
      const name = choice.slice(LOAN.length)
      const loan = loans.get(`${e.month}|${name}`) ?? { month: e.month, name, amount: 0 }
      loan.amount = round2(loan.amount - e.amount)
      loans.set(`${e.month}|${name}`, loan)
      continue
    }
    const cell = cells.get(`${e.file}|${e.month}`)
    if (!cell) continue
    const category = categories.find(c => String(c.id) === choice)
    if (!category) { cell[e.amount > 0 ? 'active' : 'expense'] += Math.abs(e.amount); continue }
    cell.lines.set(category.id, (cell.lines.get(category.id) ?? 0) + (category.flow === 'expense' ? -e.amount : e.amount))
  }
  const flows = open.map(({ account, month }): HistoryFlow => {
    const cell = cells.get(`${account}|${month}`)!
    const items: HistoryLine[] = []
    for (const [categoryId, sum] of cell.lines) {
      const amount = round2(sum)
      const flow = categories.find(c => c.id === categoryId)!.flow
      if (amount > 0) { items.push({ categoryId, amount }); cell[flow] += amount }
      else if (amount < 0) cell[flow === 'expense' ? 'active' : 'expense'] -= amount
    }
    return { account, month, active: round2(cell.active), passive: round2(cell.passive), expense: round2(cell.expense), items }
  })
  return { flows, loans: [...loans.values()].filter(l => l.amount > 0) }
}

export interface Span { first: string; last: string }
/** The days of the account's first and last operation; null: it has none */
export function spanOf(entries: Entry[], file: number): Span | null {
  const days = entries.filter(e => e.file === file).map(e => e.day).sort()
  return days.length ? { first: days[0], last: days[days.length - 1] } : null
}

/** The balance at the end of `month` ('' — before the first operation), counted back from the one after the last operation */
export const balanceAt = (entries: Entry[], file: number, closing: number, month: string): number =>
  round2(closing - entries.filter(e => e.file === file && e.month > month).reduce((s, e) => s + e.amount, 0))

/** The balance after the last operation from one known at the end of `month` */
export function closingFrom(entries: Entry[], file: number, known: { month: string; value: number }): number {
  return round2(known.value + entries.filter(e => e.file === file && e.month > known.month).reduce((s, e) => s + e.amount, 0))
}

/** Operations this close to a month's edge mean the statements hold it to the edge */
const WHOLE_MONTH_DAY = 3

/**
 * The first month the files hold whole. An account empty before its first operation was opened there; the others are
 * known from the month of theirs, and that month is whole when any file reaches its first days.
 */
export function firstWholeMonth(files: { span: Span; opening: number }[]): string | null {
  const days = files.map(f => f.span.first).sort()
  const month = files.filter(f => cents(f.opening) !== 0).map(f => f.span.first.slice(0, 7)).sort().at(-1)
  if (month === undefined) return days[0]?.slice(0, 7) ?? null
  return days[0] <= `${month}-0${WHOLE_MONTH_DAY}` ? month : shiftMonth(month, 1)
}

/** The last month the files hold whole: a quiet account may end earlier, so the latest file speaks for all */
export function lastWholeMonth(spans: Span[]): string | null {
  const last = spans.map(s => s.last).sort().at(-1)
  if (last === undefined) return null
  const month = last.slice(0, 7)
  return Number(monthEnd(month).slice(8)) - Number(last.slice(8)) < WHOLE_MONTH_DAY ? month : shiftMonth(month, -1)
}

export function monthsBetween(first: string, last: string): string[] {
  const months: string[] = []
  for (let m = first; m <= last; m = shiftMonth(m, 1)) months.push(m)
  return months
}

/** The answers worth remembering: those given now, for payees and the bank's categories alike */
export function linksOf(groups: Group[], choices: Choices): StatementLinks {
  return Object.fromEntries(groups.flatMap(g => {
    const choice = choices[g.key]
    if (choice === undefined || g.name === '') return []
    return [[g.key, /^\d+$/.test(choice) ? Number(choice) : choice]]
  }))
}
