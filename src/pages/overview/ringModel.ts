import { assetChanges, currentHoldings } from '../../domain/assetChanges'
import { accountKey } from '../../domain/accounts'
import { round2 } from '../../domain/fx'
import type { FinanceSnapshot } from '../../domain/types'

/** The ring is cut into this many ticks: one is 1% of the scale */
export const TICKS = 100
const STEP = 360 / TICKS
/** Up to this many assets are all listed; of more, the largest `ASSETS_MAX - 1` and one row for the rest */
const ASSETS_MAX = 8
const LOANS_MAX = 4

export interface RingRow {
  id: string; kind: 'asset' | 'loan'
  /** A holding's type, a loan's own ('mortgage', 'car', 'consumer') or 'rest' */
  type: string; name: string; member: string
  /** In the snapshot's currency; null: no balance or no rate */
  value: number | null
  /** The month's change; null: unknown or not told for this kind */
  delta: number | null
  /** How many records a row of small ones stands for */
  rest: number
  /** What the segment is drawn from: the positive balances only, an overdrawn account has no segment */
  weight: number
  ticks: number
  /** Where the segment starts, degrees clockwise from the right */
  from: number
  /** A CSS colour token */
  tone: string
}
export interface RingModel {
  rows: RingRow[]
  /** All the records, those behind the "rest" rows included */
  count: number
  /** The small ones can be folded into "rest" rows */
  foldable: boolean
  /** One tick is 1% of the assets, or of the debts when those are larger; null: the shares cannot be drawn */
  scale: 'assets' | 'debts' | null
}

type Item = Omit<RingRow, 'ticks' | 'from' | 'tone'>
const sum = (values: (number | null)[]) => values.some(v => v === null) ? null : round2(values.reduce<number>((a, v) => a + (v ?? 0), 0))
const largest = (a: Item, b: Item) => (b.value ?? 0) - (a.value ?? 0)

/** The largest records one by one, the small ones as one row */
function fold(items: Item[], max: number): Item[] {
  if (items.length <= max) return items
  const small = items.slice(max - 1)
  return [...items.slice(0, max - 1), { id: 'rest-' + small[0].kind, kind: small[0].kind, type: 'rest', name: '', member: '', value: sum(small.map(i => i.value)), delta: sum(small.map(i => i.delta)), weight: small.reduce((a, i) => a + i.weight, 0), rest: small.length }]
}

/** Whole ticks by the largest remainder, `total` of them in all */
export function shareTicks(values: number[], total: number): number[] {
  const all = values.reduce((a, v) => a + v, 0)
  if (all <= 0) return values.map(() => 0)
  const exact = values.map(v => v / all * total)
  const ticks = exact.map(Math.floor)
  const left = total - ticks.reduce((a, v) => a + v, 0)
  exact.map((v, i) => ({ i, part: v - ticks[i] })).sort((a, b) => b.part - a.part).slice(0, left).forEach(({ i }) => { ticks[i]++ })
  return ticks
}

/** Neighbours never share a colour: brokers are amber, the rest are blues, a teal and a grey */
function tones(items: Item[]): string[] {
  let plain = -1, broker = -1
  return items.map(i => {
    if (i.type === 'broker') return ['--chart-3', '--asset-br'][++broker % 2]
    plain++
    return plain === 0 ? '--chart-1' : ['--chart-7', '--chart-2', '--chart-5', '--chart-8'][(plain - 1) % 4]
  })
}

/**
 * What net worth is made of, as rows and as segments of one ring: the largest asset first, the second largest last, the
 * small ones between them face the list, so that the lines from the rows to the ring do not cross. Debts are an inner
 * ring at the same scale.
 */
export function ringModel(s: FinanceSnapshot, owner: string | null, expanded: boolean): RingModel {
  const c = s.capital
  if (!c) return { rows: [], count: 0, foldable: false, scale: null }
  const mine = (r: { member: string }) => owner === null || r.member === owner
  const holdings: Item[] = (assetChanges(s, 'month')?.holdings ?? currentHoldings(c, s)).filter(h => mine(h) && !(h.closed && h.valueBase === 0)).map(h => ({
    id: h.kind + accountKey(h.name, h.member), kind: 'asset' as const, type: h.type, name: h.name, member: h.member,
    value: h.valueKnown ? h.valueBase : null,
    // a home is valued once a year: no word about the months between
    delta: h.changeKnown && !(h.kind === 'realEstate' && h.change === 0) ? h.change : null, weight: h.valueKnown ? Math.max(0, h.valueBase) : 0, rest: 0,
  })).sort(largest)
  const owed: Item[] = c.loans.filter(l => mine(l) && l.balanceBase !== 0).map(l => ({
    id: 'loan' + accountKey(l.name, l.member), kind: 'loan' as const, type: l.type, name: l.name, member: l.member, value: l.balanceBase, delta: null, weight: Math.max(0, l.balanceBase ?? 0), rest: 0,
  })).sort(largest)
  const assets = expanded ? holdings : fold(holdings, ASSETS_MAX)
  const loans = expanded ? owed : fold(owed, LOANS_MAX)
  if (assets.length > 2) assets.push(...assets.splice(1, 1))
  loans.reverse()

  const known = [...assets, ...loans].every(r => r.value !== null)
  const weights = (list: Item[]) => list.map(r => r.weight)
  const own = weights(assets).reduce((a, v) => a + v, 0), debt = weights(loans).reduce((a, v) => a + v, 0)
  const scale = !known || own + debt <= 0 ? null : debt > own ? 'debts' : 'assets'
  const base = Math.max(own, debt)
  const ticksOf = (list: Item[], total: number) => scale ? shareTicks(weights(list), Math.round(total / base * TICKS)) : list.map(() => 0)
  const assetTicks = ticksOf(assets, own), loanTicks = ticksOf(loans, debt)

  // the segments between the first row's and the last one's are centred on the left, towards the list
  const middle = assetTicks.slice(1, assets.length > 2 ? -1 : undefined).reduce((a, v) => a + v, 0)
  const top = 180 + middle * STEP / 2
  const colours = tones(assets)
  let at = top
  const outer = assets.map((r, i): RingRow => {
    if (i > 0) at -= assetTicks[i] * STEP
    return { ...r, ticks: assetTicks[i], from: i === 0 ? top : at, tone: colours[i] }
  })
  let below = 128
  const inner = loans.map((r, i): RingRow => {
    below -= loanTicks[i] * STEP
    return { ...r, ticks: loanTicks[i], from: below, tone: '--debt' }
  })
  return { rows: [...outer, ...inner], count: holdings.length + owed.length, foldable: holdings.length > ASSETS_MAX || owed.length > LOANS_MAX, scale }
}

/** The angle a row's line reaches: the end of its segment nearest to the list, a little inside it */
export function ringTarget({ from, ticks }: Pick<RingRow, 'from' | 'ticks'>): number {
  const size = ticks * STEP, inset = Math.min(5, size / 2)
  return from <= 180 && from + size >= 180 ? from + size / 2 : from > 180 ? from + inset : from + size - inset
}
