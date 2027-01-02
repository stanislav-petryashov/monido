import { fireEvent, screen, within } from '@testing-library/react'
import type { FinanceSnapshot } from '../../src/domain/types'
import { CapitalRing } from '../../src/pages/overview/CapitalRing'
import { NextPayments } from '../../src/pages/overview/NextPayments'
import { ringModel, ringTarget, shareTicks } from '../../src/pages/overview/ringModel'
import { makeSnapshot } from '../helpers/snapshot'
import { renderWithSnapshot, stubPrivacyOn } from '../helpers/render'

const snapshot = makeSnapshot()
const capital = snapshot.capital!
const members = snapshot.members
const [bank] = capital.accounts
const loan = { name: 'Mortgage', member: members[0]!, type: 'mortgage', currency: 'USD', rate: 5, balance: 200, balanceBase: 200 }
/** A family with these accounts and debts only */
const family = (values: (number | null)[], debts: number[] = [], over: Partial<FinanceSnapshot> = {}): FinanceSnapshot => ({
  ...snapshot, previousCapital: null, capitalCoverage: [], ...over,
  capital: {
    ...capital, realEstate: [], securedLoans: [],
    accounts: values.map((v, i) => ({ ...bank!, name: `A${i}`, member: members[0]!, value: v ?? 1, valueBase: v })),
    loans: debts.map((v, i) => ({ ...loan, name: `L${i}`, balance: v, balanceBase: v })),
  },
})
const model = (values: (number | null)[], debts: number[] = [], expanded = false) => ringModel(family(values, debts), null, expanded)
const ticks = (m: ReturnType<typeof model>, kind: 'asset' | 'loan') => m.rows.filter(r => r.kind === kind).reduce((a, r) => a + r.ticks, 0)

describe('shareTicks', () => {
  it('gives whole ticks that add up to the total', () => {
    expect(shareTicks([1, 1, 1], 100)).toEqual([34, 33, 33])
    expect(shareTicks([999, 1], 100)).toEqual([100, 0])
    expect(shareTicks([0, 0], 100)).toEqual([0, 0])
  })
})

describe('ringModel', () => {
  it('puts the largest asset first and the second largest last, the small ones between them', () => {
    expect(model([10, 500, 30, 300]).rows.map(r => r.name)).toEqual(['A1', 'A2', 'A0', 'A3'])
  })

  it('draws assets as a full ring without overlap, and debts at the same scale', () => {
    const m = model([600, 300, 100], [250])
    expect(m.scale).toBe('assets')
    expect(ticks(m, 'asset')).toBe(100)
    expect(ticks(m, 'loan')).toBe(25)
    const outer = m.rows.filter(r => r.kind === 'asset')
    // each next segment ends where the one before it starts, and the last one meets the first from the other side
    expect(outer[1]!.from + outer[1]!.ticks * 3.6).toBeCloseTo(outer[0]!.from)
    expect(outer[2]!.from + 360).toBeCloseTo(outer[0]!.from + outer[0]!.ticks * 3.6)
  })

  it('takes the debts as the scale when they are larger than the assets', () => {
    const m = model([100], [400])
    expect([m.scale, ticks(m, 'asset'), ticks(m, 'loan')]).toEqual(['debts', 25, 100])
  })

  it('draws no shares while a balance is unknown', () => {
    const m = model([100, null])
    expect([m.scale, ticks(m, 'asset')]).toEqual([null, 0])
  })

  it('lists an overdrawn account without a segment', () => {
    const m = model([100, -20])
    expect(m.rows.map(r => [r.value, r.ticks])).toEqual([[100, 100], [-20, 0]])
  })

  it('folds the small accounts and loans of a long list, and lists them all when asked', () => {
    const values = Array.from({ length: 20 }, (_, i) => 100 - i), debts = [9, 8, 7, 6, 5]
    const m = model(values, debts)
    expect([m.count, m.foldable]).toEqual([25, true])
    expect(m.rows.filter(r => r.kind === 'asset')).toHaveLength(8)
    expect(m.rows.filter(r => r.rest).map(r => [r.kind, r.rest, r.value])).toEqual([['asset', 13, 87 * 13], ['loan', 2, 11]].map(([k, n, v]) => k === 'asset' ? [k, n, values.slice(7).reduce((a, b) => a + b, 0)] : [k, n, v]))
    expect(model(values, debts, true).rows).toHaveLength(25)
  })

  it('keeps the scale when a folded overdraft is opened', () => {
    const values = [100, 90, 80, 70, 60, 50, 40, 10, -10]
    expect([model(values, [495]).scale, model(values, [495], true).scale]).toEqual(['assets', 'assets'])
  })

  it('never gives two neighbours one colour', () => {
    const outer = model(Array.from({ length: 12 }, (_, i) => 50 - i), [], true).rows
    outer.forEach((r, i) => expect(r.tone).not.toBe(outer[(i + 1) % outer.length]!.tone))
  })

  it('keeps the lines apart: the rows from top to bottom reach the ring from top to bottom', () => {
    const rows = model([500, 116, 61, 26, 14, 283], [27, 226]).rows.filter(r => r.kind === 'asset')
    const heights = rows.map(r => Math.sin(ringTarget(r) * Math.PI / 180))
    expect([...heights].sort((a, b) => a - b)).toEqual(heights)
  })
})

describe('CapitalRing', () => {
  const show = (s: FinanceSnapshot, owner: string | null = null) =>
    renderWithSnapshot(<CapitalRing snapshot={s} owner={owner} preset="3m" net={1000} change={20} />, s)

  it('breaks an account\'s line where a balance is missing', () => {
    const s = family([100], [], { balanceHistory: ['2031-03', '2031-05', '2031-06'].map(month => ({ month, accounts: [{ ...bank!, name: 'A0', member: members[0]!, valueBase: 100 }], loans: [], realEstate: [] })) })
    show(s, members[0]!)
    const row = screen.getByText('A0').closest('li')!
    expect(row.querySelector('.capital-row__trend path')?.getAttribute('d')?.match(/M/g)).toHaveLength(2)
    expect(row.querySelectorAll('.capital-row__trend circle')).toHaveLength(1)
    // the owner is chosen in the filter above: the rows do not repeat the name
    expect(within(row).queryByText(members[0]!)).toBeNull()
  })

  it('says who holds what is held jointly in the family\'s language', () => {
    const s = family([100])
    show({ ...s, capital: { ...s.capital!, accounts: s.capital!.accounts.map(a => ({ ...a, member: 'Shared' })) } })
    expect(within(screen.getByText('A0').closest('li')!).getByText('Joint')).toBeInTheDocument()
  })

  it('distinguishes an account without a conversion rate from a zero balance', () => {
    show(family([100, null]))
    const row = screen.getByText('A1').closest('li')!
    expect(row).toHaveTextContent('No data')
    expect(row).not.toHaveTextContent('$0')
  })

  it('shows neither amounts nor shares in privacy mode', () => {
    stubPrivacyOn()
    const { container } = show(family([600, 400], [100]))
    expect(container).toHaveTextContent('•••')
    expect(container).not.toHaveTextContent('$')
    expect(container.querySelector('.capital-dial [data-row], .capital-row__trend')).toBeNull()
  })

  it('opens the folded rows and lights the segment of the row under the pointer', () => {
    const { container } = show(family(Array.from({ length: 10 }, (_, i) => 100 - i)))
    expect(screen.getByText('The rest (3)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Show all (10)' }))
    expect(screen.queryByText('The rest (3)')).toBeNull()
    fireEvent.pointerOver(screen.getByText('A0'))
    expect(container.querySelectorAll('.capital-dial .is-hot')).toHaveLength(1)
  })
})

describe('NextPayments', () => {
  const openLoans = [
    { name: 'Car loan', member: members[1]!, currency: 'EUR', next: { date: '2031-07-20', payment: 300, paymentBase: 360 }, ends: '2032-03-20' },
    { name: 'Mortgage', member: members[0]!, currency: 'USD', next: { date: '2031-07-15', payment: 1200.4, paymentBase: 1200.4 }, ends: '2040-05-15' },
  ]
  const rows = (owner: string | null, list = openLoans) => {
    const s = { ...snapshot, openLoans: list }
    const { container } = renderWithSnapshot(<NextPayments snapshot={s} owner={owner} />, s)
    return [...container.querySelectorAll('li')].map(r => r.textContent)
  }

  it('lists the nearest payment first, with the month each loan ends', () => {
    expect(rows(null)).toEqual([`July 15Mortgage${members[0]} until May 2040$1,200`, `July 20Car loan${members[1]} until March 2032€300`])
  })

  it('follows the owner filter, in the loan’s own currency', () => {
    expect(rows(members[1]!)).toEqual(['July 20Car loanuntil March 2032€300'])
  })

  it('is absent without loans', () => {
    expect(rows(null, [])).toEqual([])
    expect(screen.queryByRole('heading', { name: 'Next payments' })).toBeNull()
  })
})
