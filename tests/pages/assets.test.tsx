import { fireEvent, screen, within } from '@testing-library/react'
import { Assets } from '../../src/pages/Assets'
import { shiftMonth } from '../../src/domain/dates'
import { accountKey } from '../../src/domain/accounts'
import { DEMO_FAMILIES } from '../../src/demo/family'
import type { FinanceSnapshot } from '../../src/domain/types'
import { emptySnapshot, makeSnapshot } from '../helpers/snapshot'
import { pageText, renderWithSnapshot as renderPage, stubPrivacyOn, stubSnapshotFetch } from '../helpers/render'

vi.mock('../../src/components/charts/echarts', () => import('../helpers/echartsStub'))
vi.mock('echarts-for-react/lib/core', () => import('../helpers/echartsStub'))

const BROKEN = /NaN|Infinity|undefined/
/** An element coloured as an assessment: a status chip or avatar, or a signed change */
const VERDICT = '[data-color="error"], [data-color="success"], [data-color="warning"]'

/** A holding's row: a button that turns the chart to it */
const rowOf = (name: string) => screen.getByText(name, { selector: 'li .record-row__name' }).closest('button')!
const top = () => document.querySelector<HTMLElement>('.assets-top')!
const panels = () => [...document.querySelectorAll<HTMLElement>('.owner-panel')]
const [first, second] = DEMO_FAMILIES['en-US'].members

beforeEach(() => { stubSnapshotFetch() })
afterEach(() => { sessionStorage.removeItem('fc.viewCurrency') })

/** The fixture with the capital a month and a year back, and at the first history month; no start 3 months back */
function withStarts(over: Partial<FinanceSnapshot> = {}): FinanceSnapshot {
  const end = makeSnapshot().capital!
  const [lumiora, brisaluna] = end.accounts
  // a month back: Lumiora's roubles the same at a better rate, Brisaluna smaller, the apartment cheaper
  const prev = { ...end, date: '2031-05-31', accounts: [{ ...lumiora, valueBase: 16000.4 }, { ...brisaluna, value: 2500, valueBase: 2900.3 }], realEstate: [{ ...end.realEstate[0], value: 130000, valueBase: 130000 }] }
  const first = { ...end, date: '2030-06-30', accounts: [{ ...lumiora, valueBase: 15000 }, { ...brisaluna, valueBase: 5000 }], realEstate: [{ ...end.realEstate[0], value: 120000, valueBase: 120000 }] }
  return makeSnapshot({ previousCapital: prev, capitalCoverage: ['2031-05', '2031-06', '2030-06'].map(month => ({ month, assetsKnown: true, liquidKnown: true, capitalKnown: true, missingAccounts: [] })), capitalBack: { quarter: null, year: first, all: first }, ...over })
}

describe('Assets page', () => {
  it('explains omitted balances and fallback rates by the totals, without unrelated flow or goal warnings', () => {
    stubPrivacyOn()
    const base = makeSnapshot()
    const accounts = [
      { ...base.capital!.accounts[0], name: 'Bank|Robin', member: 'Noa', currency: 'XYZ', valueBase: null },
      { ...base.capital!.accounts[0], name: 'Zero bank', member: 'Noa', valueBase: 0 },
    ]
    const { container } = renderPage(<Assets />, makeSnapshot({ capital: { ...base.capital!, accounts }, warnings: [
      { code: 'fx_unknown_currency', ref: accountKey('Bank|Robin', 'Noa'), params: { currency: 'XYZ', name: 'Omitted balance' } },
      { code: 'missing_balance', params: { name: 'Missing balance', member: 'Noa', month: '2031-06' } },
      { code: 'fx_fallback', ref: 'RUB 2031-06-30', params: { currency: 'RUB', date: '2031-06-30', used: '2031-06-29' } },
      { code: 'missing_cashflow', params: { name: 'Unrelated flows', member: 'Noa', month: '2031-06' } },
      { code: 'fx_unknown_currency', ref: 'goal:trip', params: { currency: 'XYZ', name: 'Unrelated goal' } },
      { code: 'fx_unknown_currency', ref: accountKey('Bank', 'Robin|Noa'), params: { currency: 'XYZ', name: 'Colliding name in flows' } },
      { code: 'fx_fallback', ref: 'XYZ 2031-07-03', params: { currency: 'XYZ', date: '2031-07-03', used: '2031-07-02' } },
    ] }))
    const warnings = screen.getByRole('status')
    expect(warnings).toHaveTextContent('Omitted balance')
    expect(warnings).toHaveTextContent('Missing balance')
    expect(warnings).toHaveTextContent('2031-06-29 was used')
    expect(warnings).not.toHaveTextContent(/Unrelated flows|Unrelated goal|Colliding name|2031-07-02/)
    // a holding without a rate stays listed, its value unknown
    expect(rowOf('Bank|Robin').querySelector('.record-row__bal')).toHaveTextContent(/^—$/)
    expect(rowOf('Zero bank')).toHaveTextContent('•••')
    expect(container.textContent).not.toMatch(/15,748|47,835/)
  })

  it('does not label a converted account balance as omitted for historical cash flow of the same identity', () => {
    stubPrivacyOn()
    const base = makeSnapshot()
    const name = 'Same entity'
    const member = 'Robin'
    const ref = accountKey(name, member)
    const { container } = renderPage(<Assets />, makeSnapshot({
      capital: { ...base.capital!,
        accounts: [{ ...base.capital!.accounts[0], name, member, currency: 'USD', valueBase: 120 }],
        loans: [],
      },
      cashflow: { ...base.cashflow, rows: [{ month: '2031-05', bank: name, member, currency: 'XYZ', active: 10, passive: 0, expense: 1, activeBase: null, passiveBase: null, expenseBase: null }] },
      warnings: [{ code: 'fx_unknown_currency', ref, params: { currency: 'XYZ', name } }],
    }))
    expect(rowOf(name)).toHaveTextContent('•••')
    expect(screen.queryByRole('status')).toBeNull()
    expect(container.textContent).not.toContain('$120')
  })

  it('keeps a valid zero balance distinct from an unavailable conversion', () => {
    const base = makeSnapshot()
    renderPage(<Assets />, makeSnapshot({ capital: { ...base.capital!, accounts: [
      { ...base.capital!.accounts[0], name: 'Zero bank', valueBase: 0 },
      { ...base.capital!.accounts[1], name: 'Unavailable bank', valueBase: null },
    ] } }))
    expect(rowOf('Zero bank')).toHaveTextContent('$0')
    const unavailable = rowOf('Unavailable bank')
    expect(unavailable.querySelector('.record-row__bal')).toHaveTextContent(/^—$/)
    expect(unavailable).not.toHaveTextContent('$0')
  })

  it('leads with the family total, its change and what it is made of', () => {
    renderPage(<Assets />, withStarts())
    expect(within(top()).getByRole('heading')).toHaveTextContent('Whole family')
    expect(top().querySelector('.hl__value')).toHaveTextContent('$153,268')
    expect(top()).toHaveTextContent('+$4,367 over the month, +2.9%')
    expect([...top().querySelectorAll('dt')].map(e => e.textContent)).toEqual(['Real estate', 'Bank accounts'])
    expect(within(top()).getByRole('img')).toHaveAccessibleName(/^Whole family: value by month, .* to Jun 2031$/)
  })

  it('turns every change to the picked period', () => {
    renderPage(<Assets />, withStarts())
    fireEvent.click(within(screen.getByRole('group', { name: 'Period of the changes' })).getByRole('button', { name: 'All time' }))
    expect(top()).toHaveTextContent('+$13,268 since Jun 2030, +9.5%')
    expect(rowOf('City apartment')).toHaveTextContent('+$14,000')
    expect(rowOf('Lumiora Bank')).toHaveTextContent('only')
  })

  it('shows a panel per owner: what is held jointly first, counted once and not split', () => {
    const base = withStarts()
    const joint = (c: NonNullable<FinanceSnapshot['capital']>) => ({ ...c, realEstate: c.realEstate.map(r => ({ ...r, member: 'Shared' })) })
    renderPage(<Assets />, { ...base, members: [first, second], capital: joint(base.capital!) as typeof base.capital, previousCapital: joint(base.previousCapital as never) })
    expect(panels()[0]).toHaveAccessibleName('Joint')
    expect(panels()[0].querySelector('.lane__avatar--pair')).toHaveTextContent(`${first[0]}${second[0]}`)
    expect(panels()[0]).toHaveTextContent('$134,000')
    expect(top().querySelector('.hl__value')).toHaveTextContent('$153,268')
  })

  it('turns the figure and the chart to a pressed row, with a link to its record, and back', () => {
    renderPage(<Assets />, withStarts())
    fireEvent.click(rowOf('Lumiora Bank'))
    expect(rowOf('Lumiora Bank')).toHaveAttribute('aria-current', 'true')
    expect(within(top()).getByRole('heading')).toHaveTextContent('Lumiora Bank')
    expect(within(top()).getByRole('link', { name: 'Open the account' })).toHaveAttribute('href', `/accounts#${encodeURIComponent(JSON.stringify(['Lumiora Bank', first]))}`)
    fireEvent.click(rowOf('City apartment'))
    expect(within(top()).getByRole('link', { name: 'Open the property' })).toHaveAttribute('href', '/real-estate#City%20apartment')
    fireEvent.click(within(top()).getByRole('button', { name: 'Show the whole family' }))
    expect(within(top()).getByRole('heading')).toHaveTextContent('Whole family')
  })

  it('turns to an owner pressed in the panel\'s head', () => {
    renderPage(<Assets />, withStarts())
    const panel = screen.getByRole('region', { name: first })
    fireEvent.click(within(panel).getAllByRole('button')[0])
    expect(within(top()).getByRole('heading')).toHaveTextContent(first)
  })

  it('one owner of everything needs no name and no second total', () => {
    const base = withStarts()
    const mine = <T extends { member: string }>(rows: T[]) => rows.map(r => ({ ...r, member: first }))
    const own = <C extends { accounts: { member: string }[]; realEstate: { member: string }[] }>(c: C) => ({ ...c, accounts: mine(c.accounts), realEstate: mine(c.realEstate) })
    renderPage(<Assets />, { ...base, capital: own(base.capital!), previousCapital: own(base.previousCapital!) })
    expect(panels()).toHaveLength(1)
    expect(panels()[0].querySelector('.owner-panel__head')).toBeNull()
    expect(within(top()).getByRole('heading')).toHaveTextContent('Assets, June 2031')
  })

  it('covers all time when the year has no change', () => {
    const base = withStarts()
    const months = Array.from({ length: 20 }, (_, i) => shiftMonth('2031-06', i - 19))
    const s = { ...base, history: months.map(m => ({ date: `${m}-28`, assets: 1, liabilities: 0, netWorth: 1 })),
      capitalCoverage: months.map(month => ({ month, assetsKnown: true, liquidKnown: true, capitalKnown: true, missingAccounts: [] })),
      balanceHistory: months.map((month, i) => ({ month, accounts: [], loans: [], realEstate: [{ name: 'City apartment', member: '', valueBase: i < 3 ? 120000 : 134000 }] })) }
    renderPage(<Assets />, s)
    fireEvent.click(rowOf('City apartment'))
    expect(top()).toHaveTextContent('There were no changes over the year, so the chart covers all time.')
    expect(within(top()).getByRole('img')).toHaveAccessibleName('City apartment: value by month, Nov 2029 to Jun 2031')
  })

  it('without any period shows the total alone, no switch and no changes', () => {
    renderPage(<Assets />, makeSnapshot({ capitalCoverage: [{ month: '2031-06', assetsKnown: true, liquidKnown: true, capitalKnown: true, missingAccounts: [] }] }))
    expect(screen.queryByRole('group', { name: 'Period of the changes' })).toBeNull()
    expect(top().querySelector('.hl__value')).toHaveTextContent('$184,508')
    expect(top().querySelector('.assets-top__change')).toBeNull()
    expect(rowOf('City apartment').querySelector('.record-row__chg')).toBeEmptyDOMElement()
    expect(screen.queryByText(/changes since/)).toBeNull()
  })

  it('with one closed month has no period, no chart and no history', () => {
    renderPage(<Assets />, makeSnapshot({ history: makeSnapshot().history.slice(-1) }))
    expect(within(top()).queryByRole('img')).toBeNull()
    expect(screen.queryByText('History')).toBeNull()
  })

  it('falls back to the first period with a start', () => {
    renderPage(<Assets />, withStarts({ previousCapital: null }))
    expect(screen.queryByRole('button', { name: 'Month' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Year' })).toHaveAttribute('aria-pressed', 'true')
    expect(top()).toHaveTextContent('over the year')
  })

  it('offers the periods that have a start', () => {
    renderPage(<Assets />, withStarts())
    const pills = screen.getByRole('group', { name: 'Period of the changes' })
    expect(within(pills).getAllByRole('button').map(b => b.textContent)).toEqual(['Month', 'Year', 'All time'])
    expect(within(pills).getByRole('button', { name: 'Month' })).toHaveAttribute('aria-pressed', 'true')
  })

})

describe('Assets: the blocks', () => {
  it('carries no verdict colour: a change is a fact, not an assessment', () => {
    const { container } = renderPage(<Assets />, withStarts())
    expect(container.querySelector(VERDICT)).toBeNull()
  })

  it('renders an empty database without broken numbers or a zero next to "No data"', () => {
    const { container } = renderPage(<Assets />, emptySnapshot())
    expect(pageText(container)).not.toMatch(BROKEN)
    expect(pageText(container)).not.toContain('$0')
  })
})
