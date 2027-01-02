import type { HistoryPoint } from '../domain/types'
import { monthOf, shiftMonth } from '../domain/dates'
import { todaysMoneyFactor } from '../domain/goals'

/**
 * "In today's money": the inflation rate when the dashboard is in the inflation's currency; else why it cannot be shown
 * (no inflation set, or another currency: there it would mix exchange rates into inflation).
 */
export type RealLine = { ratePct: number } | { unavailable: 'no-inflation' } | { unavailable: 'other-currency'; currency: string }
export type CapitalHistoryPreset = '3m' | '6m' | '12m' | 'all'
interface CapitalMonthRange { from: string; to: string }
interface CapitalMonth { month: string; point: HistoryPoint | null }
export interface CapitalHistoryState {
  preset: CapitalHistoryPreset
  /** The amounts in the last month's prices */
  real: boolean
  selectedMonth: string | null
}
export interface CapitalHistoryModel {
  selected: CapitalMonth[]
  range: CapitalMonthRange | null
}

export function initialCapitalHistoryState(): CapitalHistoryState {
  return { preset: '12m', real: false, selectedMonth: null }
}

export function capitalPresetRange(history: readonly HistoryPoint[], preset: CapitalHistoryPreset): CapitalMonthRange | null {
  if (!history.length) return null
  const first = monthOf(history[0].date)
  const to = monthOf(history[history.length - 1].date)
  // N months of change need N + 1 balances: "12 months" starts at the balance a year before the latest, like the year's delta
  const from = preset === 'all' ? first : shiftMonth(to, -Number.parseInt(preset))
  return { from: from < first ? first : from, to }
}

/** The history in the last month's prices: one inflation rate for all of it (todaysMoneyFactor) */
export function inTodaysMoney(history: readonly HistoryPoint[], ratePct: number): HistoryPoint[] {
  const last = history.length ? monthOf(history[history.length - 1].date) : ''
  return history.map(p => {
    const k = todaysMoneyFactor(monthOf(p.date), last, ratePct)
    return { ...p, assets: p.assets * k, liabilities: p.liabilities * k, netWorth: p.netWorth * k }
  })
}

/** One slot per calendar month of the preset's range; a gap never acquires a value. */
export function buildCapitalHistory(history: readonly HistoryPoint[], preset: CapitalHistoryPreset, unavailableMonths: readonly string[] = []): CapitalHistoryModel {
  const range = capitalPresetRange(history, preset)
  const selected: CapitalMonth[] = []
  if (range) {
    const unavailable = new Set(unavailableMonths)
    const points = new Map(history.map(p => [monthOf(p.date), p]))
    for (let month = range.from; month <= range.to; month = shiftMonth(month, 1)) selected.push({ month, point: unavailable.has(month) ? null : points.get(month) ?? null })
  }
  return { selected, range }
}

export function resolveCapitalHistory(history: readonly HistoryPoint[], state: CapitalHistoryState, unavailableMonths?: readonly string[]): { model: CapitalHistoryModel; selectedMonth: string | null } {
  const model = buildCapitalHistory(history, state.preset, unavailableMonths)
  const { range } = model, month = state.selectedMonth
  return { model, selectedMonth: range && (month && month >= range.from && month <= range.to ? month : range.to) }
}
