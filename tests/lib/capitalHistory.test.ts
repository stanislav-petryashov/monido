import type { HistoryPoint } from '../../src/domain/types'
import { realReturn } from '../../src/domain/goals'
import { buildCapitalHistory, capitalPresetRange, initialCapitalHistoryState, inTodaysMoney, resolveCapitalHistory } from '../../src/lib/capitalHistory'
import { growthForHistory } from '../../src/lib/snapshotSelectors'

const history: HistoryPoint[] = [
  { date: '2031-01-31', assets: 100, liabilities: 20, netWorth: 80 },
  { date: '2031-03-31', assets: 150, liabilities: 10, netWorth: 140 },
  { date: '2031-04-30', assets: 160, liabilities: 0, netWorth: 160 },
]

it('keeps calendar gaps and actual zeros without mutating snapshot points', () => {
  const before = structuredClone(history)
  const m = buildCapitalHistory(history, 'all')
  expect(m.selected.map(x => [x.month, x.point?.netWorth, x.point?.liabilities])).toEqual([['2031-01', 80, 20], ['2031-02', undefined, undefined], ['2031-03', 140, 10], ['2031-04', 160, 0]])
  expect(history).toEqual(before)
})

it('a preset of N months shows N months of change: its first point is the balance N months before the latest', () => {
  const months = Array.from({ length: 24 }, (_, i) => ({ ...history[0], date: `${2030 + Math.floor(i / 12)}-${String(i % 12 + 1).padStart(2, '0')}-28` }))
  expect(capitalPresetRange(months, '12m')).toEqual({ from: '2030-12', to: '2031-12' })
  expect(capitalPresetRange(months, '3m')).toEqual({ from: '2031-09', to: '2031-12' })
})

it.each(['3m', '6m', '12m', 'all'] as const)('counts preset %s from the latest historical month', preset => {
  expect(capitalPresetRange(history, preset)).toEqual({ from: '2031-01', to: '2031-04' })
})

it('crosses years and leap months by calendar rather than elapsed milliseconds', () => {
  const h = [{ ...history[0], date: '2023-12-31' }, { ...history[2], date: '2024-03-31' }]
  expect(capitalPresetRange(h, '3m')).toEqual({ from: '2023-12', to: '2024-03' })
  expect(capitalPresetRange([{ ...history[0], date: '2023-11-30' }, { ...history[2], date: '2024-02-29' }], '3m')).toEqual({ from: '2023-11', to: '2024-02' })
  expect(buildCapitalHistory(h, 'all').selected.map(m => m.month)).toEqual(['2023-12', '2024-01', '2024-02', '2024-03'])
})

it('handles empty and single-point histories without inventing points', () => {
  expect(capitalPresetRange([], '12m')).toBeNull()
  expect(buildCapitalHistory([], 'all')).toEqual({ selected: [], range: null })
  expect(buildCapitalHistory([history[0]], 'all').selected).toHaveLength(1)
})

it('the chosen month stays while it is in the range; the latest one stands for none or one outside', () => {
  const defaults = initialCapitalHistoryState()
  expect(defaults).toEqual({ preset: '12m', real: false, selectedMonth: null })
  expect(resolveCapitalHistory(history, defaults).selectedMonth).toBe('2031-04')
  const state = { ...defaults, selectedMonth: '2031-02' }
  expect(resolveCapitalHistory(history, state).selectedMonth).toBe('2031-02')
  expect(resolveCapitalHistory(history.slice(1), state)).toMatchObject({ selectedMonth: '2031-04', model: { range: { from: '2031-03', to: '2031-04' } } })
  expect(resolveCapitalHistory([], state)).toMatchObject({ selectedMonth: null, model: { range: null } })
})

it('moves presets with appended snapshots', () => {
  const h = [...history, { ...history[2], date: '2031-05-31' }]
  expect(resolveCapitalHistory(h, { ...initialCapitalHistoryState(), preset: '3m' }).model.range).toEqual({ from: '2031-02', to: '2031-05' })
})

it('uses actual endpoint dates and the existing CAGR/rule of 72', () => {
  const h = [history[0], { ...history[0], date: '2032-01-31', netWorth: 96.8 }]
  const g = growthForHistory(h)
  expect(g.months).toBe(12)
  expect(g.cagrPct).toBeCloseTo(21)
  expect(g.doublingYears).toBeCloseTo(72 / 21)
})

it('suppresses CAGR when a finite ratio overflows after conversion to percent', () => {
  expect(growthForHistory([{ ...history[0], netWorth: 1 }, { ...history[0], date: '2032-01-31', netWorth: 1e308 }])).toEqual({ months: 12, cagrPct: null, doublingYears: null })
})

it.each([0, -10, NaN, Infinity])('suppresses invalid growth endpoint %s', netWorth => {
  expect(growthForHistory([history[0], { ...history[2], netWorth }]).cagrPct).toBeNull()
  expect(growthForHistory([{ ...history[0], netWorth }, history[2]]).cagrPct).toBeNull()
  expect(growthForHistory([])).toEqual({ months: 0, cagrPct: null, doublingYears: null })
  expect(growthForHistory([history[0]]).cagrPct).toBeNull()
})

it('masks unavailable slots without shifting the range', () => {
  const model = buildCapitalHistory(history, 'all', ['2031-01', '2031-03'])
  expect(model.range).toEqual({ from: '2031-01', to: '2031-04' })
  expect(model.selected.map(m => m.point?.assets ?? null)).toEqual([null, null, null, 160])
})

it('in today\'s money each month is lifted to the last month\'s prices: the last one stays, the year\'s growth is the real one', () => {
  const year: HistoryPoint[] = [
    { date: '2030-04-30', assets: 1000, liabilities: 100, netWorth: 900 },
    { date: '2030-10-31', assets: 1100, liabilities: 0, netWorth: 1100 },
    { date: '2031-04-30', assets: 1200, liabilities: 120, netWorth: 1080 },
  ]
  const real = inTodaysMoney(year, 10)
  expect(real[0].assets).toBeCloseTo(1100, 6)
  expect(real[0].liabilities).toBeCloseTo(110, 6)
  expect(real[1].netWorth).toBeCloseTo(1100 * Math.sqrt(1.1), 6)
  expect(real[2]).toEqual(year[2])
  expect(real[2].netWorth / real[0].netWorth - 1).toBeCloseTo(realReturn(0.2, 0.1), 10)
  expect(inTodaysMoney([], 10)).toEqual([])
})
