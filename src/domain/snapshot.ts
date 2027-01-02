import { accountKey, latestPerAccount, normalizeClass } from './accounts'
import { countsAtHand, dueForAnswer, moneyAtHand } from './availability'
import { capitalAt, capitalHistory, loanSchedules, toHistoryPoint } from './capital'
import { monthChange } from './capitalChange'
import { monthFlowExtras } from './flowExtras'
import { milestones } from './milestones'
import { AVERAGE_MONTHS, averagedRows, PLAN_MONTHS, byMonthMemberName, closedMonth, convertCashflow, convertLoanPayments, emergencyMonths, fundExpense, groupBy, monthTotals, planYear, ratelessLoans, savingsRate, summarize } from './cashflow'
import { isoDate, latestMonth, monthEnd, monthOf, shiftMonth } from './dates'
import { currentPaymentIndex, payoffDate } from './loans'
import { loanPaymentsFor, openMonths, type AccountClosure } from './monthClose'
import { convert, convertRounded, round2 } from './fx'
import { categorisedMonths, mandatorySpending } from './spending'
import {
  allocateGoals, expectedReturn, unknownSavingsPlan, computeCagr, computeCoastFire, fireValues, isFireGoal,
  monthsUntil, realReturn, requiredCagr,
} from './goals'
import { computeHealth } from './health'
import { computeGrowthBeyondSavings } from './returns'
import type {
  AccountLifecycleEvidence, CapitalSnapshot, CashflowRowBase, FinanceRows, FinanceSnapshot, FireSummary, GoalItem, GoalRow, Inflation, MsgParams, OpenLoan, Rates, RateLookup, Warning,
} from './types'

/** Warnings that name a member — shared by the snapshot and the prompt tests. */
export function missingBalanceWarning(name: string, member: string, month: string): Warning {
  return { code: 'missing_balance', ref: accountKey(name, member), params: { name, member, month } }
}
export function missingCashflowWarning(bank: string, member: string, month: string): Warning {
  return { code: 'missing_cashflow', ref: accountKey(bank, member), params: { name: bank, member, month } }
}

/** Months named in the open-month warning; the rest are counted. */
const OPEN_MONTHS_NAMED = 3
/** the order of missing accounts by their key: what `localeCompare` gives, with one collator for the whole sort */
const byKey = new Intl.Collator()

const sameParams = (a: MsgParams | undefined, b: MsgParams | undefined) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {})

/** Every day a rate is needed for: balance month ends, cash-flow and loan-payment months, today. */
export function requiredRateDates(rows: Pick<FinanceRows, 'assets' | 'cashflow' | 'loanPayments' | 'categorySpending'>, today: Date): string[] {
  const dates = new Set<string>([isoDate(today)])
  for (const a of rows.assets) dates.add(monthEnd(monthOf(a.date)))
  for (const c of rows.cashflow) dates.add(`${monthOf(c.date)}-01`)
  for (const p of rows.loanPayments) dates.add(`${monthOf(p.date)}-01`)
  for (const s of rows.categorySpending) dates.add(`${monthOf(s.date)}-01`)
  return [...dates].sort()
}

/** Each currency the rows actually use: accounts, flows, loans, properties and goals, open months included. */
function usedCurrencies(rows: FinanceRows): Set<string> {
  const codes = new Set<string>()
  for (const a of rows.assets) codes.add(a.currency)
  for (const c of rows.cashflow) codes.add(c.currency)
  for (const p of rows.loanPayments) codes.add(p.currency)
  for (const s of rows.categorySpending) codes.add(s.currency)
  for (const r of rows.realEstate) { codes.add(r.currency); codes.add(r.purchase_currency) }
  for (const l of rows.loans) codes.add(l.currency)
  for (const g of rows.goals) codes.add(g.currency)
  return codes
}

/**
 * Every currency a rate is needed for, sorted, without USD: the project's currencies, the inflation currency and each
 * currency the rows actually use (a row may keep a currency that has since left the project list).
 */
export function requiredRateCurrencies(rows: FinanceRows): string[] {
  const codes = new Set<string>([...rows.currencies, ...usedCurrencies(rows)])
  if (rows.inflationCurrency) codes.add(rows.inflationCurrency)
  codes.delete('USD')
  return [...codes].sort()
}

const rounded = (v: number | null) => (v === null ? null : round2(v))

/**
 * The inflation real growth is measured against: the family's own figure, else the official one the server filled in. Inflation
 * belongs to the currency the family spends in, so the two net worths real growth compares are taken in that currency
 * (each at its own month-end rate), whatever the snapshot's base; they are null without a latest or a year-ago point,
 * without a rate of the inflation currency on that date, or when that month's capital is partial (`known`).
 */
function inflationOf(
  rows: FinanceRows, rateAt: RateLookup, latest: CapitalSnapshot | null, yearAgo: CapitalSnapshot | null, known: (month: string) => boolean,
  schedules: ReturnType<typeof loanSchedules>,
): Inflation | null {
  const ratePct = rows.parameters.inflation_rate
  const currency = rows.inflationCurrency
  const year = rows.inflationYear ?? null
  if (ratePct === undefined || !currency) return null
  if (!latest || !yearAgo) return { ratePct, currency, year, netWorthNow: null, netWorthYearAgo: null }
  const netWorthIn = (c: CapitalSnapshot) =>
    !known(monthOf(c.date)) || convert(1, 'USD', currency, rateAt(c.date)) === null ? null : capitalAt(rows, monthOf(c.date), rateAt, currency, schedules).netWorth
  return { ratePct, currency, year, netWorthNow: netWorthIn(latest), netWorthYearAgo: netWorthIn(yearAgo) }
}

/**
 * Net worth growth over the year beyond inflation, %, in the inflation currency: (1 + growth) / (1 + inflation) − 1, what a
 * year-ago amount buys now (realReturn); null — not computable or a year ago ≤ 0.
 */
function realGrowthYoy(inflation: Inflation | null): number | null {
  if (!inflation) return null
  const { netWorthNow: now, netWorthYearAgo: then, ratePct } = inflation
  if (now === null || then === null || then <= 0) return null
  return realReturn(now / then - 1, ratePct / 100) * 100
}

export interface SnapshotInputs {
  rows: FinanceRows
  rateAt: RateLookup
  /** The currency every amount of the snapshot is converted to, each at the rate of its own date */
  baseCurrency: string
  /** The family's default currency, echoed into the snapshot so the client can mark it; the domain does not use it */
  familyCurrency: string
  today: Date
}

/**
 * While the family does not track income and expenses, the snapshot reads no flows: the stored ones stay in their tables
 * and count again once tracking is back on. Every flow figure then shows its "no data" state, not a zero.
 */
function withoutFlows(rows: FinanceRows): FinanceRows {
  return { ...rows, cashflow: [], loanPayments: [], spendingCategories: [], categorySpending: [], flowLines: [] }
}

/** context: the name is not a title (the reserved category, the manual amount) — the client words it by the context, not by `name` */
function unknownCurrency(currency: string, name: string, ref: string, context?: string): Warning {
  return { code: 'fx_unknown_currency', ref, params: context ? { currency, name, context } : { currency, name } }
}

/** Rows of months that are not closed yet: the months named (as many as OPEN_MONTHS_NAMED), and per month its account names. */
function openMonthWarning(outside: { month: string; name: string }[]): Warning {
  const months = [...new Set(outside.map(o => o.month))].sort()
  // params: `months` — the named months; per month, its account names under the month itself
  const named = months.slice(0, OPEN_MONTHS_NAMED)
  const params: MsgParams = { months: named, more: months.length - named.length }
  for (const m of named) params[m] = [...new Set(outside.filter(o => o.month === m).map(o => o.name))]
  return { code: 'open_month_rows', params }
}

/** Cashflow gaps stay distinct from canonical capital coverage. */
function missingCashflowWarnings(
  closed: string | null, accountRowsByMonth: Map<string, CashflowRowBase[]>, closures: AccountClosure[],
): Warning[] {
  const out: Warning[] = []
  // an account closed in exactly that month (it may have other closings in other lives of its name)
  const closedIn = new Set(closures.map(c => JSON.stringify([accountKey(c.name, c.member), c.closedMonth])))
  const closedBy = (name: string, member: string, month: string) => closedIn.has(JSON.stringify([accountKey(name, member), month]))
  if (closed) {
    // a loan payment is not an account: a finished loan has no row this month, and that is no gap
    const prevMonth = latestMonth([...accountRowsByMonth.keys()].filter(m => m < closed))
    const now = accountRowsByMonth.get(closed) ?? []
    for (const r of (prevMonth && accountRowsByMonth.get(prevMonth)) || []) {
      if (closedBy(r.bank, r.member, r.month)) continue
      if (!now.some(x => x.bank === r.bank && x.member === r.member)) {
        out.push(missingCashflowWarning(r.bank, r.member, closed))
      }
    }
  }
  return out
}

/** Every amount the snapshot shows or sums that has no rate: every month's balances (history counts them as 0), the cashflow rows, the category spending. */
function unknownRateWarnings(history: CapitalSnapshot[], cfRows: CashflowRowBase[], rows: FinanceRows, rateAt: RateLookup, base: string): Warning[] {
  const out: Warning[] = []
  for (const point of history) {
    for (const a of point.accounts) if (a.valueBase === null) out.push(unknownCurrency(a.currency, a.name, accountKey(a.name, a.member)))
    for (const r of point.realEstate) if (r.valueBase === null) out.push(unknownCurrency(r.currency, r.name, `real_estate:${r.name}`))
    for (const l of point.loans) if (l.balanceBase === null) out.push(unknownCurrency(l.currency, l.name, `loan:${l.name}`))
  }
  for (const r of cfRows) if (r.expenseBase === null || r.activeBase === null || r.passiveBase === null) out.push(unknownCurrency(r.currency, r.bank, r.loan ? `loan:${r.bank}` : accountKey(r.bank, r.member)))
  for (const r of rows.categorySpending) {
    const category = rows.spendingCategories.find(c => c.id === r.category_id)
    const name = category?.name
    const kind = category?.kind
    if (name !== undefined && convert(r.amount, r.currency, base, rateAt(`${monthOf(r.date)}-01`)) === null) out.push(unknownCurrency(r.currency, name, `category:${r.category_id}`, kind === 'loan_payment' ? 'loan_payments' : undefined))
  }
  return out
}

/**
 * The FIRE goal's summary at today's rates; null without such a goal or without a rate for its currency (the goal already has an
 * fx_unknown_currency warning). Its forecast is the plan's own month (allocateGoals grows it at `annualReturn`, the family's
 * expected return); another saving is the Goals page's own trial. `monthlySavings` null — unknown: no forecast.
 * @public (exported for the page tests' fixtures)
 */
export function fireSummary(
  goals: GoalRow[], todayRates: Rates, base: string, monthlySavings: number | null, today: Date, history: CapitalSnapshot[],
  partial: ReadonlySet<string>, annualReturn: number,
): FireSummary | null {
  const fireGoal = goals.find(isFireGoal)
  if (!fireGoal) return null
  const targetBase = convert(fireGoal.target, fireGoal.currency, base, todayRates)
  const currentBase = convert(fireGoal.current, fireGoal.currency, base, todayRates)
  if (targetBase === null || currentBase === null) return null
  // The projection starts from what the goal has saved — the same amount as its progress. Net worth
  // includes housing, which earns no return and will not be sold for the goal.
  const months = monthsUntil(fireGoal.target_date, today)
  const reached = currentBase >= targetBase
  const plan = monthlySavings === null ? null
    : allocateGoals(goals, monthlySavings, today, todayRates, base, undefined, annualReturn).allocations.find(a => a.goal.id === fireGoal.id)!
  return {
    goalId: fireGoal.id,
    targetBase: round2(targetBase),
    currentBase: round2(currentBase),
    progressPct: targetBase > 0 ? round2((currentBase / targetBase) * 100) : 0,
    reached,
    // a reached goal is not in the plan's months: it is reached now, whatever is saved
    forecastMonth: reached ? monthOf(isoDate(today)) : plan?.projectedDate ?? null,
    // fireValues returns months + 1 values and monthsUntil is never negative: index months is the last one
    atDeadlineBase: plan ? round2(fireValues(currentBase, plan.shares, annualReturn, months)[months]!) : null,
    coastFire: computeCoastFire(currentBase, targetBase, annualReturn, months),
    actualCagr: computeCagr(history.map(toHistoryPoint), partial),
    requiredCagr: requiredCagr(currentBase, targetBase, months),
  }
}

export function buildSnapshot({ rows, rateAt, baseCurrency: base, familyCurrency, today }: SnapshotInputs): FinanceSnapshot {
  const warnings: Warning[] = []
  // one warning per distinct text: the text follows from the code and the params
  const warn = (w: Warning) => {
    if (!warnings.some(x => x.code === w.code && sameParams(x.params, w.params))) warnings.push(w)
  }

  const trackFlows = rows.trackFlows
  if (!trackFlows) rows = withoutFlows(rows)
  // The dashboard sees closed months only: a half-entered month must not drag net worth down.
  const closedSet = new Set(rows.closedMonths.map(m => m.month))
  const all = rows
  rows = {
    ...all,
    assets: all.assets.filter(a => closedSet.has(monthOf(a.date))),
    cashflow: all.cashflow.filter(c => closedSet.has(monthOf(c.date))),
    loanPayments: all.loanPayments.filter(p => closedSet.has(monthOf(p.date))),
    categorySpending: all.categorySpending.filter(s => closedSet.has(monthOf(s.date))),
    flowLines: all.flowLines.filter(l => closedSet.has(monthOf(l.date))),
  }
  // the rows of open months, named: «there are some rows» does not help to find them
  const outside = [
    ...all.assets.filter(a => !closedSet.has(monthOf(a.date))).map(a => ({ month: monthOf(a.date), name: a.name })),
    ...all.cashflow.filter(c => !closedSet.has(monthOf(c.date))).map(c => ({ month: monthOf(c.date), name: c.bank })),
  ]

  const schedules = loanSchedules(rows)
  const history = capitalHistory(rows, rateAt, base, schedules)
  const latest = history.at(-1) ?? null
  const capitalPerUsd = latest && base !== 'USD' ? rateAt(latest.date)[base] : undefined
  const historyByMonth = new Map(history.map(c => [monthOf(c.date), c]))
  // the capital at the end of the month n months before the latest one; null — that month has no observation
  const back = (n: number) => (latest && historyByMonth.get(shiftMonth(monthOf(latest.date), -n))) ?? null
  const prev = back(1)
  const yearAgo = back(12)

  const cfRows = [...convertCashflow(rows.cashflow, rateAt, base), ...convertLoanPayments(rows.loanPayments, rows.loans, rateAt, base)]
    .sort(byMonthMemberName)
  const closed = closedMonth(cfRows)
  // a closed month with a rateless row has unknown totals: counting that row as 0 would fake the savings rate and health
  const closedTotals = closed ? monthTotals(cfRows, closed) : null
  const avg3m = summarize(cfRows, closed, AVERAGE_MONTHS)
  const avg12m = summarize(cfRows, closed, PLAN_MONTHS)
  const spendingByMonth = categorisedMonths(rows, rows.spendingCategories, cfRows, 'expense', rateAt, base, warn)
  const incomeByMonth = categorisedMonths(rows, rows.spendingCategories, cfRows, 'income', rateAt, base, warn)

  const endpoint = latest ? monthOf(latest.date) : null
  // every closing of an account through the endpoint, oldest first: a name reused after a closing may be closed again
  const closures = new Map<string, string[]>()
  for (const c of rows.closures.filter(c => endpoint && c.closedMonth <= endpoint && closedSet.has(c.closedMonth)).sort((a, b) => a.closedMonth.localeCompare(b.closedMonth))) {
    const key = accountKey(c.name, c.member)
    closures.set(key, [...(closures.get(key) ?? []), c.closedMonth])
  }
  const observations = groupBy(rows.assets.filter(a => a.class !== 'real_estate' && a.class !== 'loan'), a => monthOf(a.date))
  const seen = new Map<string, { evidence: AccountLifecycleEvidence; class: ReturnType<typeof normalizeClass>; currency: string; closings: string[] }>()
  const capitalCoverage: FinanceSnapshot['capitalCoverage'] = []
  for (const month of [...closedSet].sort()) {
    for (const a of latestPerAccount(observations.get(month) ?? [])) {
      const key = accountKey(a.name, a.member)
      const member = a.member ?? ''
      const previous = seen.get(key)
      const closings = closures.get(key) ?? []
      seen.set(key, {
        // the evidence names the latest closing; the coverage below looks at each of them
        evidence: { name: a.name, member, firstObservedMonth: previous?.evidence.firstObservedMonth ?? month, lastObservedMonth: month, closedMonth: closings.at(-1) ?? null },
        class: normalizeClass(a.class), currency: a.currency, closings,
      })
    }
    // sorted by the map's own keys with one collator: the same order as localeCompare, without rebuilding keys per comparison
    // not missing when a closing falls between its last balance and this month (the account was closed then)
    const missingAccounts = [...seen.entries()].filter(([, { evidence: a, closings }]) =>
      a.lastObservedMonth < month && !closings.some(c => c >= a.lastObservedMonth && c < month),
    ).sort(([a], [b]) => byKey.compare(a, b))
      .map(([, { evidence: a, class: accountClass, currency }]) => ({ name: a.name, member: a.member, class: accountClass, currency, lastObservedMonth: a.lastObservedMonth }))
    const capital = historyByMonth.get(month)
    const known = (values: (number | null)[]) => values.every(v => v !== null && Number.isFinite(v))
    const assetsKnown = !!capital && missingAccounts.length === 0 && known([...capital.accounts.map(a => a.valueBase), ...capital.realEstate.map(a => a.valueBase)])
    const capitalKnown = assetsKnown && !!capital && known(capital.loans.map(l => l.balanceBase))
    // the liquid money is the bank accounts': known when each is observed this month and converts
    const liquidKnown = !!capital && !missingAccounts.some(a => a.class === 'bank') && known(capital.accounts.filter(a => a.class === 'bank').map(a => a.valueBase))
    capitalCoverage.push({ month, assetsKnown, liquidKnown, capitalKnown, missingAccounts })
  }
  const accountLifecycle = [...seen.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([, value]) => value.evidence)

  // indexed by month once: each closed month below looks up its rows
  const cfByMonth = groupBy(cfRows, r => r.month)
  const accountRowsByMonth = groupBy(cfRows.filter(r => !r.loan), r => r.month)
  const coverageByMonth = new Map(capitalCoverage.map(c => [c.month, c]))
  const latestCoverage = (endpoint && coverageByMonth.get(endpoint)) || { capitalKnown: false }
  // a month whose net worth is partial (a balance missing or without a rate) gives no change, growth or real growth
  const capitalKnownIn = (month: string) => coverageByMonth.get(month)?.capitalKnown === true
  const partial = new Set(capitalCoverage.filter(c => !c.capitalKnown).map(c => c.month))
  const growthBeyondSavings = trackFlows ? computeGrowthBeyondSavings(history, cfRows, partial) : null
  const knownChange = (from: CapitalSnapshot | null) =>
    latest && from && capitalKnownIn(monthOf(latest.date)) && capitalKnownIn(monthOf(from.date)) ? round2(latest.netWorth - from.netWorth) : null
  const inflation = inflationOf(rows, rateAt, latest, yearAgo, capitalKnownIn, schedules)
  const analysisMonths = [...closedSet].sort().map(month => {
    const capital = historyByMonth.get(month) ?? null
    const missing = missingCashflowWarnings(month, accountRowsByMonth, rows.closures)
    const flows = cfByMonth.get(month) ?? []
    const capitalKnown = coverageByMonth.get(month)?.capitalKnown === true
    const cashflowKnown = flows.length > 0 && !missing.some(w => w.code === 'missing_cashflow')
      && flows.every(r => [r.activeBase, r.passiveBase, r.expenseBase].every(v => v !== null && Number.isFinite(v)))
      && (capital?.accounts ?? []).every(a => flows.some(r => !r.loan && r.bank === a.name && r.member === a.member))
    return { month, capital: capitalKnown, cashflow: cashflowKnown }
  })

  // a month without complete flows (tracking off, history imported as balances, an account without its row) is broken down in the balances form
  const analysisByMonth = new Map(analysisMonths.map(a => [a.month, a]))
  const capitalChange = [...closedSet].sort().map(month => {
    const end = historyByMonth.get(month)
    if (!end) return { month, reason: 'no_balance' as const }
    // a closed month without balances before this one is a missing balance, not the start of history
    if (!historyByMonth.has(shiftMonth(month, -1)) && history.some(c => monthOf(c.date) < month)) return { month, reason: 'no_balance' as const, at: shiftMonth(month, -1) }
    // a month whose cash flow misses an account (or a rate) has no known saving: it is broken down by balances
    const flows = analysisByMonth.get(month)?.cashflow ? cfByMonth.get(month) ?? [] : []
    return monthChange({
      month, start: historyByMonth.get(shiftMonth(month, -1)) ?? null, end,
      startComplete: capitalKnownIn(shiftMonth(month, -1)), endComplete: capitalKnownIn(month),
      rateAt, base, flows: flows.length ? flows : null, schedules,
      transfers: rows.accountTransfers.filter(t => monthOf(t.date) === month),
    })
  })

  // the family's, and with several people each one's own: a free-source line (a card, cash) names nobody, so it is in the family's only
  const people = [...new Set(cfRows.map(r => r.member).filter(Boolean))]
  const memberCategories = (people.length > 1 ? people : []).map(member => {
    const lines = { categorySpending: [], flowLines: rows.flowLines.filter(l => l.member === member) }
    const months = (direction: 'income' | 'expense') => categorisedMonths(lines, rows.spendingCategories, cfRows.filter(r => r.member === member), direction, rateAt, base)
    return { member, spending: months('expense'), income: months('income') }
  })
  const flowExtras = [null, ...memberCategories.map(m => m.member)].flatMap(member => {
    const own = <T extends { member: string | null }>(list: T[]) => (member === null ? list : list.filter(x => x.member === member))
    const cashflow = own(cfRows), transfers = own(rows.accountTransfers)
    const has = new Set([...cashflow.map(r => r.month), ...(member === null ? [] : transfers.map(t => monthOf(t.date)))])
    return monthFlowExtras({
      member, months: [...closedSet].sort().filter(month => has.has(month)), cashflow, transfers, schedules, loans: own(rows.loans), rateAt, base,
      spending: memberCategories.find(m => m.member === member)?.spending ?? spendingByMonth,
    })
  })

  const openLoans = rows.loans.flatMap((loan): OpenLoan[] => {
    const schedule = schedules.get(loan.name) ?? []
    const last = schedule.at(-1), next = schedule[currentPaymentIndex(schedule, today)]
    const ends = payoffDate(schedule) ?? last?.date
    if (loan.status === 'closed' || String(loan.issue_date).slice(0, 10) > isoDate(today) || !ends || !next || ends <= isoDate(today)) return []
    return [{
      name: loan.name, member: loan.member ?? '', currency: loan.currency, ends,
      next: next.scheduledPayment > 0 ? { date: next.date, payment: round2(next.scheduledPayment), paymentBase: convertRounded(next.scheduledPayment, loan.currency, base, rateAt(latest?.date ?? isoDate(today))) } : null,
    }]
  }).sort((a, b) => a.ends.localeCompare(b.ends))

  // the year's payments the accounts' expenses hold: a month closed before loan payments had lines of their own, or before the loan was entered
  const recorded = new Set(cfRows.filter(r => r.loan).map(r => `${r.month}|${r.bank}`))
  const unsplit = [...new Set(averagedRows(cfRows, closed, PLAN_MONTHS).map(r => r.month))].flatMap(month =>
    loanPaymentsFor(month, rows.loans, rows.earlyPayments, null).filter(l => !recorded.has(`${month}|${l.name}`))
      // without a rate the payment stays among the expenses it is part of
      .map(l => convert(l.scheduled, l.currency, base, rateAt(`${month}-01`)) ?? 0))
  const loansInExpenses = round2(unsplit.reduce((sum, amount) => sum + amount, 0) / Math.max(1, avg12m.months))

  // null — the month has no balances, or an account that counts is missing or without a rate
  const atHand = (month: string) => {
    const capital = historyByMonth.get(month)
    if (!capital || coverageByMonth.get(month)?.missingAccounts.some(a => countsAtHand(a, rows.availability))) return null
    return moneyAtHand(capital.accounts, rows.availability, month)
  }
  const latestAtHand = latest && atHand(monthOf(latest.date))

  // The emergency fund month by month, as the health list counts it; the milestones also need flows in the month and 3 months of them
  const fundOf = (month: string) => {
    const money = atHand(month)
    const window = summarize(cfRows, month, PLAN_MONTHS)
    if (!money || window.months === 0) return null
    return { value: emergencyMonths(money.amount, window.expensePerMonth), months: window.months, expense: window.expensePerMonth }
  }
  const fundHistory = [...closedSet].sort().map(month => ({ month, months: rounded(fundOf(month)?.value ?? null) }))
  const closings = new Map(rows.closedMonths.map(c => [c.month, c]))
  const found = milestones({
    months: capitalChange.map(change => {
      const month = change.month
      const fund = fundOf(month)
      const strict = fund && fund.months >= 3 && analysisByMonth.get(month)?.cashflow && cfByMonth.has(month) ? fund : null
      const capital = historyByMonth.get(month)
      return {
        month, source: closings.get(month)?.source ?? 'wizard', closedAt: closings.get(month)?.closedAt, complete: capitalKnownIn(month), netWorth: capital?.netWorth ?? null,
        fundMonths: strict?.value ?? null, expensePerMonth: strict?.expense ?? null, change,
        loanBalances: Object.fromEntries((capital?.loans ?? []).map(l => [l.name, l.balance])),
      }
    }),
    loans: rows.loans.map(l => ({ name: l.name, closedDate: l.status === 'closed' && l.closed_date ? String(l.closed_date).slice(0, 10) : null })),
    currency: base,
  })

  if (!rows.assets.length) warn({ code: 'empty_data', params: { context: 'balances' } })
  if (trackFlows && !rows.cashflow.length) warn({ code: 'empty_data', params: { context: 'cashflow' } })
  if (outside.length) warn(openMonthWarning(outside))
  for (const a of (endpoint && coverageByMonth.get(endpoint)?.missingAccounts) || []) warn(missingBalanceWarning(a.name, a.member, endpoint!))
  for (const w of missingCashflowWarnings(closed, accountRowsByMonth, rows.closures)) warn(w)
  if (latest && !yearAgo) warn({ code: 'short_history' })
  // the inflation currency without a rate at either end: real growth is unknown, said like any rateless amount (rule 1)
  if (inflation && latest && yearAgo && [latest, yearAgo].some(c => convert(1, 'USD', inflation.currency, rateAt(c.date)) === null)) {
    warn(unknownCurrency(inflation.currency, inflation.currency, 'inflation', 'inflation'))
  }
  for (const w of unknownRateWarnings(history, cfRows, rows, rateAt, base)) warn(w)
  for (const l of ratelessLoans(openLoans)) warn(unknownCurrency(l.currency, l.name, `loan:${l.name}`))

  // Goals, FIRE and `rates` use today's rate; it is looked up only when needed, so a USD snapshot
  // whose goals are all in USD does not warn about a fallback rate for today.
  const todayDate = isoDate(today)
  const todayRates = rows.goals.some(g => g.currency !== base) || base !== 'USD' ? rateAt(todayDate) : {}
  const items: GoalItem[] = rows.goals.map(g => {
    const targetBase = convertRounded(g.target, g.currency, base, todayRates)
    if (targetBase === null) warn(unknownCurrency(g.currency, g.name, `goal:${g.id}`))
    return { ...g, targetBase, currentBase: convertRounded(g.current, g.currency, base, todayRates) }
  })
  // the year's average, not the last months': a repair does not move every goal, and a bonus is not planned with; not tracked: the savings are
  // unknown, not zero — no shortfall, no pace, no forecast
  // a loan running now without a rate: unknown, as its payment is
  // tracked but no closed month with flows yet (a new family, a balances-only history import): unknown too, not zero
  const monthlySavings = trackFlows && avg12m.months > 0 && !ratelessLoans(openLoans).length
    ? Math.max(0, planYear({ asOf: { closedMonth: closed }, cashflow: { rows: cfRows, avg12m, loansInExpenses }, income: { months: incomeByMonth }, openLoans }).net) : null
  const annualReturn = expectedReturn(rows.parameters)
  const planned = allocateGoals(rows.goals, monthlySavings ?? 0, today, todayRates, base, undefined, annualReturn)
  const plan = monthlySavings === null ? unknownSavingsPlan(planned) : planned
  const fire = fireSummary(rows.goals, todayRates, base, monthlySavings, today, history, partial, annualReturn)

  const mandatory = mandatorySpending(spendingByMonth, closed)

  return {
    generatedAt: today.toISOString(),
    baseCurrency: base,
    expectedReturn: annualReturn,
    familyCurrency,
    currencies: rows.currencies,
    // the shown currency counts too: a tab left in another one still needs the switch to come back
    severalCurrencies: new Set([...usedCurrencies(all), familyCurrency, base]).size > 1,
    members: rows.members,
    asOf: { capitalDate: latest?.date ?? null, closedMonth: closed, openMonths: openMonths([...closedSet], today), today: isoDate(today) },
    rates: base !== 'USD' && todayRates[base] ? { date: todayDate, perUsd: todayRates[base] } : null,
    capitalRate: latest && capitalPerUsd ? { date: latest.date, perUsd: capitalPerUsd } : null,
    openLoans,
    capital: latest ? {
      ...latest,
      monthDelta: knownChange(prev),
      yoyDelta: knownChange(yearAgo),
    } : null,
    history: history.map(toHistoryPoint),
    balanceHistory: history.map(c => ({
      month: monthOf(c.date),
      accounts: c.accounts.map(({ name, member, valueBase }) => ({ name, member, valueBase })),
      realEstate: c.realEstate.map(({ name, member, valueBase }) => ({ name, member, valueBase })),
      loans: c.loans.map(({ name, member, balanceBase }) => ({ name, member, balanceBase })),
    })),
    moneyAtHand: latestAtHand?.amount ?? null,
    goalMoney: latestAtHand?.goals ?? null,
    answersDue: !!latest && latest.accounts.some(a => dueForAnswer(a, rows.availability, monthOf(latest.date))),
    analysisMonths,
    accountLifecycle,
    capitalCoverage,
    previousCapital: prev,
    capitalBack: latest ? { quarter: back(3), year: yearAgo, all: history[0] !== latest ? history[0] : null } : {},
    capitalChange,
    flowExtras,
    memberCategories,
    fundHistory,
    milestones: found.milestones,
    markCrossings: found.crossings,
    growthBeyondSavings,
    cashflow: {
      closedMonth: closedTotals, rows: cfRows, avg3m, avg12m, loansInExpenses,
      savingsRatePct: closedTotals && savingsRate(closedTotals.income, closedTotals.expense),
    },
    spending: { months: spendingByMonth, mandatory },
    income: { months: incomeByMonth },
    health: latest ? computeHealth({ capital: latest, month: closedTotals, openLoans, fundExpense: fundExpense(avg12m), moneyAtHand: latestAtHand?.amount ?? null, coverage: latestCoverage, realGrowthYoy: realGrowthYoy(inflation) }) : null,
    goals: { items, plan, fire },
    parameters: rows.parameters,
    inflation,
    trackFlows,
    warnings,
  }
}
