// The Income and expenses page's own state, kept in the address (`?p=quarter&m=2026-07&who=Ryan&vs=year&category=11`) so the title
// row's finding (rendered by the shell, outside the page) reads the same period, and a reload or a shared link keeps it.
import { setQueryParams, useQuerySearch } from '../../lib/queryAddress'
import { cashflowPeriodView, COMPARE_WITH, type CompareWith, flowMonths, flowPeople, flowsOf } from '../../domain/cashflowPeriod'
import { MONTH_RE } from '../../domain/dates'
import { ASSET_PERIODS, type AssetPeriod, type FinanceSnapshot } from '../../domain/types'

interface PageState {
  kind: AssetPeriod
  /** The period's last month; null — the default, the last closed month */
  month: string | null
  /** Whose income and expenses; null — the family's */
  who: string | null
  /** What the figures are compared with; a base the period does not have shows as the usual */
  vs: CompareWith
  /** The category opened under its row (its own screen on a phone); null — none */
  category: number | null
}

/** The state as the address holds it; anything malformed is the default */
function readState(search: string): PageState {
  const q = new URLSearchParams(search)
  const kind = ASSET_PERIODS.find(p => p === q.get('p')) ?? 'month'
  const month = q.get('m') ?? ''
  const category = Number(q.get('category'))
  return { kind, month: MONTH_RE.test(month) ? month : null, who: q.get('who') || null, vs: COMPARE_WITH.find(v => v === q.get('vs')) ?? 'usual', category: Number.isSafeInteger(category) && category > 0 ? category : null }
}

/** The page state and its setter: a change replaces the address (the period is not a history step) unless `push`, for a category that opens as its own screen */
export function usePageState(): [PageState, (change: Partial<PageState>, push?: boolean) => void] {
  const search = useQuerySearch()
  const state = readState(search)
  const set = (change: Partial<PageState>, push = false) => {
    const next = { ...readState(window.location.search), ...change }
    setQueryParams({ p: next.kind === 'month' ? null : next.kind, m: next.month, who: next.who, vs: next.vs === 'usual' ? null : next.vs, category: next.category === null ? null : String(next.category) }, push)
  }
  return [state, set]
}

/** The period's figures for the person the address names, for the family when it names none of its people */
export function pageView(s: FinanceSnapshot, { kind, month, who, vs }: PageState) {
  const people = flowPeople(s)
  const person = who !== null && people.includes(who) ? who : null
  const own = person === null ? s : flowsOf(s, person)
  return { people, person, own, view: cashflowPeriodView(own, kind, month, flowMonths(s.cashflow.rows), vs) }
}
