// The Income and expenses page's figures over a period the person picks (a month, a quarter, a year, all time, ending at
// a closed month) and the one baseline the page compares with: "usual" — the median month of the last six closed months
// before the period — or, when the person asks, the period before or the same months a year ago. The averages elsewhere (avg3m, avg12m, the cushion) are not this page's.
import type { SpendingRecords } from './api'
import { flowsByMember, monthTotals, ratelessRow, savingsRate, trend } from './cashflow'
import { monthsBetween, shiftMonth } from './dates'
import { round2, roundTo } from './fx'
import type { CategorisedMonth } from './spending'
import type { AssetPeriod, CashflowRowBase, CategoryFlow, CategoryKind, FinanceSnapshot, MonthFlow, MonthTotals } from './types'

/** How many closed months before the period "usual" reads */
export const USUAL_MONTHS = 6
const LENGTH: Record<AssetPeriod, number> = { month: 1, quarter: 3, year: 12, all: Infinity }

const median = (values: number[]): number | null => {
  const s = [...values].sort((a, b) => a - b), n = s.length
  // n > 0 past the first test: both middle indices are within the array
  return n === 0 ? null : n % 2 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2
}

/** The closed months with flows, oldest first */
export const flowMonths = (rows: CashflowRowBase[]): string[] => [...new Set(rows.map(r => r.month))].sort()

/** The period's months that have flows: the calendar months up to `end` (1, 3, 12 or all of them) */
export function periodMonths(months: string[], end: string, kind: AssetPeriod): string[] {
  const from = kind === 'all' ? '' : shiftMonth(end, -(LENGTH[kind] - 1))
  return months.filter(m => m >= from && m <= end)
}

export interface PeriodFlows {
  months: number
  income: number; active: number; passive: number; expense: number; net: number
  /** The loan payments inside `expense` */
  loans: number
  /** Savings rate of the period, %; null without income */
  rate: number | null
  /** The average month: what a longer period is compared with "usual" by */
  perMonth: { income: number; expense: number; net: number }
}

/** The period's sums and its average month; null — no month, or a month has a row without a rate (its totals are unknown) */
export function periodFlows(rows: CashflowRowBase[], months: string[]): PeriodFlows | null {
  const inPeriod = rows.filter(r => months.includes(r.month))
  if (!months.length || inPeriod.some(ratelessRow)) return null
  // no rateless row: every month's totals are known
  const t = trend(inPeriod) as MonthTotals[]
  const sum = (k: 'income' | 'active' | 'passive' | 'expense') => round2(t.reduce((n, m) => n + m[k], 0))
  // a person may have nothing of their own in one of the family's months: it is a month of zeros
  const income = sum('income'), expense = sum('expense'), n = months.length
  const net = round2(income - expense)
  return {
    months: n, income, active: sum('active'), passive: sum('passive'), expense, net, loans: round2(inPeriod.reduce((k, x) => k + (x.loan ? x.expenseBase! : 0), 0)), rate: savingsRate(income, expense),
    perMonth: { income: round2(income / n), expense: round2(expense / n), net: round2(net / n) },
  }
}

export interface UsualMonth { months: string[]; income: number; expense: number; net: number; rate: number | null }

/**
 * "Usual": the median month (income, expenses, net and the savings rate each on its own) of the last USUAL_MONTHS closed
 * months before `first`, fewer at the start of history; months with a rateless row are left out. Null — none before.
 */
export function usualMonth(rows: CashflowRowBase[], first: string): UsualMonth | null {
  const rateless = new Set(rows.filter(ratelessRow).map(r => r.month))
  const before = (trend(rows.filter(r => r.month < first && !rateless.has(r.month))) as MonthTotals[]).slice(-USUAL_MONTHS)
  if (!before.length) return null
  const med = (pick: (m: (typeof before)[number]) => number) => round2(median(before.map(pick))!)
  const rates = before.map(m => savingsRate(m.income, m.expense)).filter((r): r is number => r !== null)
  const rate = median(rates)
  return { months: before.map(m => m.month), income: med(m => m.income), expense: med(m => m.expense), net: med(m => m.net), rate: rate === null ? null : roundTo(rate, 1) }
}

/** What the page's figures stand beside: the usual month, as many months right before the period, or the same months a year earlier */
export const COMPARE_WITH = ['usual', 'prev', 'year'] as const
export type CompareWith = (typeof COMPARE_WITH)[number]

/**
 * The months of a base period; null — not offered: all time, a year against "a year ago" (the same as the period before),
 * or a month of it that is not closed with flows or has a rateless row; for one person, also a base with nothing of theirs.
 */
export function compareMonths(rows: CashflowRowBase[], all: string[], kind: AssetPeriod, end: string, vs: 'prev' | 'year'): string[] | null {
  const n = LENGTH[kind]
  if (kind === 'all' || (kind === 'year' && vs === 'year')) return null
  const last = shiftMonth(end, vs === 'prev' ? -n : -12)
  const months = Array.from({ length: n }, (_, i) => shiftMonth(last, i - n + 1))
  const own = rows.filter(r => months.includes(r.month))
  return own.length > 0 && !own.some(ratelessRow) && months.every(m => all.includes(m)) ? months : null
}

/** The average month of a base period, in the shape of the usual one */
function baseMonth(rows: CashflowRowBase[], months: string[]): UsualMonth | null {
  const f = periodFlows(rows, months)
  return f && { months, ...f.perMonth, rate: f.rate }
}

export interface CategoryRow {
  id: number; name: string; kind: CategoryKind; flow: CategoryFlow; oneOff: boolean
  /**
   * The period's sum and its average month over the period's months with category data: 0 for a category with a usual
   * and no line in the period; null — a line of it has no rate, its sum is unknown
   */
  value: number | null; perMonth: number | null
  /**
   * The median of the up-to-six months with category data before the period (a month split in full without the
   * category is 0); null — none,
   * or the category has a line in fewer than half of those months (a one-time repair is not usual).
   * Against a base period: its average month over the base's months with category data, as `perMonth` is the period's;
   * null — a line of it has no rate, or the base has none of it and is not split in full
   */
  usual: number | null
  /** How many months `usual` read */
  usualCount: number
  /** perMonth − usual; null without a usual or without a known sum */
  delta: number | null
}

export interface CategoryPeriod {
  /** Largest first */
  rows: CategoryRow[]
  /** What the categories leave unallocated in the period; null — a month's is unknown (a rate is missing) */
  unallocated: number | null
  /** The direction's total over the months with category data */
  total: number | null
  /** The period's months that have category data, and how many months the period has */
  months: string[]
  /** How many months before the period with category data the usual reads (0 — no comparison) */
  usualMonths: number
}

/**
 * One direction's categories over the period against usual (`data`: categorisedMonths, so only months with a category
 * line; a month the screen never split is not a month of zeros). A month need not be fully split: a category's usual
 * reads the months where it has a line and, as 0, the fully split months without one; a month with an unallocated remainder
 * says nothing about a category it has no line for. With `base` (the months of a base period) the comparison is with the
 * average month of those instead.
 */
export function categoryUsual(data: CategorisedMonth[], months: string[], base?: string[]): CategoryPeriod {
  const have = data.filter(m => months.includes(m.month))
  const from = months[0]
  const prior = base ? data.filter(m => base.includes(m.month)) : from === undefined ? [] : data.filter(m => m.month < from).slice(-USUAL_MONTHS)
  // usual needs the category in at least half of those months: a one-time repair is not a usual expense to compare with
  const usualIn = (id: number) => !!base || 2 * prior.filter(m => m.categories.some(x => x.categoryId === id)).length >= prior.length
  // a line without a rate makes its category's sum unknown, not smaller
  const sums = new Map<number, { c: CategorisedMonth['categories'][number]; value: number | null }>()
  for (const m of have) for (const c of m.categories) {
    const was = sums.get(c.categoryId)
    sums.set(c.categoryId, { c, value: was?.value === null || c.amountBase === null ? null : (was?.value ?? 0) + c.amountBase })
  }
  // a category usual before the period but without a line in it: it went to 0 there (the period has category data)
  if (have.length) for (const m of prior) for (const c of m.categories) if (!sums.has(c.categoryId) && usualIn(c.categoryId)) sums.set(c.categoryId, { c, value: 0 })
  const fullySplit = (m: CategorisedMonth) => m.unallocatedBase !== null && m.unallocatedBase <= 0.01
  const averageIn = (id: number): number | null => {
    const lines = prior.flatMap(m => m.categories.filter(x => x.categoryId === id))
    if (!prior.length || lines.some(x => x.amountBase === null) || (!lines.length && !prior.every(fullySplit))) return null
    return lines.reduce((n, x) => n + x.amountBase!, 0) / prior.length
  }
  const k = Math.max(1, have.length)
  const rows = [...sums.values()].map(({ c, value }): CategoryRow => {
    const values = usualIn(c.categoryId) ? prior.flatMap(m => {
      const line = m.categories.find(x => x.categoryId === c.categoryId)
      if (!line) return fullySplit(m) ? [0] : []
      return line.amountBase === null ? [] : [line.amountBase]
    }) : []
    const usual = base ? averageIn(c.categoryId) : median(values), perMonth = value === null ? null : round2(value / k)
    return {
      id: c.categoryId, name: c.name, kind: c.kind, flow: c.flow, oneOff: c.oneOff, value: value === null ? null : round2(value), perMonth,
      usual: usual === null ? null : round2(usual), usualCount: base ? prior.length : values.length, delta: usual === null || perMonth === null ? null : round2(perMonth - usual),
    }
  }).sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
  const known = (pick: (m: CategorisedMonth) => number | null) => have.some(m => pick(m) === null) ? null : round2(have.reduce((n, m) => n + pick(m)!, 0))
  return { rows, unallocated: known(m => m.unallocatedBase), total: known(m => m.totalBase), months: have.map(m => m.month), usualMonths: prior.length }
}

/** The order of the money-flow diagram too */
const KINDS: readonly CategoryKind[] = ['loan_payment', 'mandatory', 'optional']

/** A kind of expense with its categories, or what no category holds */
export interface ExpenseGroup {
  kind: CategoryKind | 'unallocated'
  /** null — a line of it has no rate */
  amount: number | null
  /** Largest first; `bar` — percent of the largest category of all kinds, one rule for the whole list; 0 while an amount is unknown */
  rows: (CategoryRow & { bar: number })[]
}

/** The period's expenses by kind, then the unallocated remainder when half a unit or more of it is left (or it is unknown) */
export function expenseGroups({ rows, unallocated }: CategoryPeriod): ExpenseGroup[] {
  const largest = rows.some(r => r.value === null) ? 0 : Math.max(0, ...rows.map(r => r.value!))
  const groups = KINDS.flatMap((kind): ExpenseGroup[] => {
    const own = rows.filter(r => r.kind === kind)
    if (!own.length) return []
    const amount = own.some(r => r.value === null) ? null : round2(own.reduce((n, r) => n + r.value!, 0))
    return [{ kind, amount, rows: own.map(r => ({ ...r, bar: largest > 0 ? Math.max(0, r.value! / largest) * 100 : 0 })) }]
  })
  return unallocated !== null && Math.round(unallocated) <= 0 ? groups : [...groups, { kind: 'unallocated', amount: unallocated, rows: [] }]
}

/** One category month by month since categories began (0 in a month with data but no line) and its largest month */
export function categorySeries(source: CategorisedMonth[], id: number): { months: { month: string; value: number | null }[]; top: { month: string; value: number } | null } {
  // a line without a rate: that month's amount is unknown (null), not 0
  const months = source.map(m => {
    const c = m.categories.find(x => x.categoryId === id)
    return { month: m.month, value: c ? (c.amountBase === null ? null : round2(c.amountBase)) : 0 }
  })
  const top = months.reduce<{ month: string; value: number } | null>((best, m) => (m.value !== null && m.value > 0 && (!best || m.value > best.value) ? { month: m.month, value: m.value } : best), null)
  return { months, top }
}

/**
 * Where a category's money of `month` came from: the accounts whose lines hold it (in the account's currency) and the
 * other sources (a card, cash) with their lines (in the line's currency), largest first; of one person — their accounts only
 */
export function categorySources(records: Pick<SpendingRecords, 'accounts' | 'sources'>, id: number, month: string, member: string | null = null) {
  const accounts = records.accounts.filter(a => a.month === month && (member === null || a.member === member)).flatMap(a => a.items.filter(i => i.categoryId === id)
    .map(i => ({ bank: a.bank, member: a.member, currency: a.currency, amount: i.amount, other: false })))
  const sources = (member === null ? records.sources : []).filter(s => s.month === month).flatMap(s => s.items.filter(i => i.categoryId === id)
    .map(i => ({ bank: s.source, member: '', currency: i.currency, amount: i.amount, other: true })))
  return [...accounts, ...sources].sort((a, b) => b.amount - a.amount)
}

/** Who brought, spent and saved over the period; a loan payment counts to the loan's owner; null — a row of theirs has no rate */
export const periodMembers = (rows: CashflowRowBase[], months: string[]) =>
  flowsByMember(rows.filter(r => months.includes(r.month))).map(({ member, income, expense }) => ({
    member, income, expense,
    net: income === null || expense === null ? null : round2(income - expense),
    rate: income === null || expense === null ? null : savingsRate(income, expense),
  }))

/** The page's finding: a translation key, its params (amounts as numbers, formatted by the page) and the category it names (worded by the page: the reserved one's name is a key) */
export interface Finding { key: string; params: Record<string, number>; category?: Pick<CategoryRow, 'kind' | 'name'> }

const F = 'cashflowPage.finding'

/**
 * The finding under the title: the expenses against the usual month — per month for a longer period, with the category
 * behind most of it when they grew: the one that grew most, or `rare`, one with no usual month (a repair). Null — no usual month to compare with. What was saved is the page's own figures.
 */
export function cashflowFinding(flows: PeriodFlows, usual: UsualMonth | null, grew: CategoryRow | null, rare: CategoryRow | null = null): Finding | null {
  if (!usual) return null
  const diff = round2(flows.perMonth.expense - usual.expense)
  const each = flows.months > 1 ? 'PerMonth' : ''
  if (Math.round(diff) === 0) return { key: `${F}.expenseUsual`, params: {} }
  if (diff < 0) return { key: `${F}.expenseBelow${each}`, params: { amount: -diff } }
  if (rare && rare.perMonth! > Math.max(0, grew?.delta ?? 0)) return { key: `${F}.expenseAbove${each}Rare`, params: { amount: diff, spent: rare.perMonth! }, category: rare }
  if (grew && grew.delta !== null && Math.round(grew.delta) > 0) return { key: `${F}.expenseAbove${each}Top`, params: { amount: diff, delta: grew.delta }, category: grew }
  return { key: `${F}.expenseAbove${each}`, params: { amount: diff } }
}

/** The chart's window around the period: 13 months for a month or a quarter, 24 for a year, the whole history for all time */
const WINDOW: Record<AssetPeriod, number> = { month: 13, quarter: 13, year: 24, all: Infinity }

export interface CashflowPeriodView {
  /** The last closed month with flows (rule 4): the default end, and the month the categories screen's action names */
  last: string
  /** The period's last month and its months with flows, oldest first */
  end: string
  months: string[]
  /** Every month with flows, oldest first: what "‹ ›" steps through */
  all: string[]
  /** The calendar months the period spans, from its start (not before the first closed month) to `end`: more than `months` when some have no flows (a catch-up) */
  calendarMonths: number
  flows: PeriodFlows | null
  /** null — nothing before the period (all time, the start of history) */
  usual: UsualMonth | null
  /** What the figures and `expenses` are compared with: the choice (the usual when the asked base is not there), what may be chosen with its months, and the base's average month */
  compare: { vs: CompareWith; options: { vs: CompareWith; months: string[] }[]; base: UsualMonth | null }
  expenses: CategoryPeriod
  income: CategoryPeriod
  members: ReturnType<typeof periodMembers>
  /** The chart's months, oldest first, ending at the period's end; a month with a rateless row has null totals */
  chart: MonthFlow[]
  finding: Finding | null
}

/** Who has income or expenses of their own, in the family's order; none when one person has all of it */
export function flowPeople(s: Pick<FinanceSnapshot, 'members' | 'cashflow'>): string[] {
  const found = new Set(s.cashflow.rows.map(r => r.member).filter(Boolean))
  return found.size > 1 ? [...s.members.filter(m => found.delete(m)), ...found] : []
}

/** The snapshot whose flows and categories are one person's: the page's figures for them are computed as the family's are */
export function flowsOf(s: FinanceSnapshot, member: string): FinanceSnapshot {
  const rows = s.cashflow.rows.filter(r => r.member === member), own = s.memberCategories.find(m => m.member === member)
  return {
    ...s,
    cashflow: { ...s.cashflow, rows, closedMonth: s.asOf.closedMonth === null ? null : monthTotals(rows, s.asOf.closedMonth) },
    spending: { ...s.spending, months: own?.spending ?? [] }, income: { months: own?.income ?? [] },
  }
}

/**
 * Everything the page shows for a period ending at `month` (the last closed one when it is not a month with flows); null — no
 * flows. `all` — the family's months, when `s` is one person's (`flowsOf`): the periods stay the same for everyone. The finding is always against the usual.
 */
export function cashflowPeriodView(s: FinanceSnapshot, kind: AssetPeriod, month: string | null, all = flowMonths(s.cashflow.rows), vs: CompareWith = 'usual'): CashflowPeriodView | null {
  // the closed months' boundary, not the closed month's totals: a rateless row blanks its periods, not the page
  const last = s.asOf.closedMonth
  const rows = s.cashflow.rows
  const firstFlow = all[0]
  if (!last || firstFlow === undefined) return null
  const end = month && all.includes(month) ? month : last
  const months = periodMonths(all, end, kind)
  // the history starts at the first closed month, which may be a balances-only one before the first month with flows
  const historyStart = s.history[0]?.date.slice(0, 7)
  const first = historyStart && historyStart < firstFlow ? historyStart : firstFlow
  const start = kind === 'all' ? first : shiftMonth(end, -(LENGTH[kind] - 1))
  const calendarMonths = monthsBetween(start < first ? first : start, end) + 1
  const flows = periodFlows(rows, months)
  const usual = months[0] === undefined ? null : usualMonth(rows, months[0])
  const options = COMPARE_WITH.flatMap(v => {
    const base = v === 'usual' ? usual?.months ?? [] : compareMonths(rows, all, kind, end, v)
    return base ? [{ vs: v, months: base }] : []
  })
  const chosen = options.find(o => o.vs === vs && vs !== 'usual')
  const byUsual = categoryUsual(s.spending.months, months)
  const grew = byUsual.rows.reduce<CategoryRow | null>((top, r) => ((r.delta ?? 0) > (top?.delta ?? 0) ? r : top), null)
  // with no split month before the period every category lacks a usual one: none of them stands out
  const rare = byUsual.usualMonths === 0 ? null : byUsual.rows.reduce<CategoryRow | null>((top, r) => (r.usual === null && (r.perMonth ?? 0) > (top?.perMonth ?? 0) ? r : top), null)
  const window = all.filter(m => m <= end).slice(-Math.min(WINDOW[kind], all.length))
  const flowOf = new Map(trend(rows).map(m => [m.month, m]))
  return {
    last, end, months, all, calendarMonths, flows, usual,
    compare: { vs: chosen?.vs ?? 'usual', options, base: chosen ? baseMonth(rows, chosen.months) : usual },
    expenses: chosen ? categoryUsual(s.spending.months, months, chosen.months) : byUsual,
    income: categoryUsual(s.income.months, months),
    members: periodMembers(rows, months),
    chart: window.map(m => flowOf.get(m) ?? { month: m, income: 0, active: 0, passive: 0, expense: 0, net: 0 }),
    finding: flows ? cashflowFinding(flows, usual, grew, rare) : null,
  }
}

/** The first month with category lines of a direction; null — none */
export const categoriesSince = (source: CategorisedMonth[]): string | null => source[0]?.month ?? null
