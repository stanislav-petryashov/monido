import { fireEvent, screen, within } from '@testing-library/react'
import { CapitalBridge } from '../../src/pages/cashflow/CapitalBridge'
import { changeStory, type PeriodChange } from '../../src/domain/capitalStory'
import type { Milestone, MonthChangeGap } from '../../src/domain/types'
import { renderWithSnapshot, stubPrivacyOn } from '../helpers/render'

const march: PeriodChange = {
  months: ['2026-03'], form: 'tracked', start: 12_480_000, end: 12_225_000,
  rows: { saved: 85_000, debtPaid: 22_000, investments: -40_000, fx: -310_000, property: 0, unexplained: -12_000 },
  items: {
    debtPaid: [{ kind: 'loan', name: 'Mortgage', member: 'Oleg', currency: 'USD', amount: 22_000 }],
    fx: [
      { kind: 'account', name: 'USD deposit', member: 'Ira', currency: 'USD', amount: -276_000, native: 34_500 },
      { kind: 'account', name: 'Cash dollars', member: 'Oleg', currency: 'USD', amount: -34_000, native: 4_250 },
    ],
    property: [], investments: [{ kind: 'account', name: 'Broker', member: 'Oleg', currency: 'USD', amount: -40_000 }],
  },
  pairs: [], rates: [{ currency: 'USD', start: 92, end: 84 }],
  candidates: [{ name: 'Brokerage IIS', member: 'Ira', reason: 'no_transfer', change: -9_000 }, { name: 'Cash', member: 'Oleg', reason: 'no_record', change: -3_000 }],
}
const show = (change: PeriodChange | MonthChangeGap, yard: { negative: number; total: number; largest: boolean } | null = { negative: 5, total: 12, largest: true }, milestones?: Milestone[]) =>
  renderWithSnapshot(<CapitalBridge change={change} story={'rows' in change ? changeStory(change) : null} yard={yard} periodName="March 2026"
    recordPaths={{ account: '/accounts', loan: '/loans' }} fmt={v => `${v < 0 ? '−' : ''}$${Math.abs(v).toLocaleString('en-US')}`} milestones={milestones} />)
const loan = (month: string): Milestone => ({ month, kind: 'loanPaidOff', params: { name: 'Car loan' }, headline: true, celebrated: true, announced: true })
const yearOf = (months: string[]): PeriodChange => ({ ...march, months })
const region = () => within(document.querySelector<HTMLElement>('.cf-card')!)

describe('CapitalBridge', () => {
  it('reads the sentence, the yardstick and the rows of a down month, none that would read 0', () => {
    show(march)
    expect(region().getByText(/fell by \$255,000\. The main cause is exchange rates: USD went from 92 to 84, that is −\$310,000\./)).toBeInTheDocument()
    expect(region().getByText('With the paid-off debt, you saved $107,000 yourselves.')).toBeInTheDocument()
    expect(region().getByText('Prices and rates lowered net worth in 5 of 12 months, most of all in this one.')).toBeInTheDocument()
    const values = [...document.querySelectorAll('.cc-row .cc-row__value')].map(v => v.textContent)
    expect(values).toEqual(['$12,480,000', '+$107,000', '+$85,000', '+$22,000', '−$350,000', '−$40,000', '−$310,000', '−$12,000', '$12,225,000'])
  })

  it('opens the largest cause by default, with its accounts', () => {
    show(march)
    expect(region().getByRole('button', { name: /Exchange rates/ })).toHaveAttribute('aria-expanded', 'true')
    expect(region().getByRole('link', { name: 'USD deposit' })).toHaveAttribute('href', expect.stringMatching(/^\/accounts#/))
    expect(document.querySelector('.cc-detail')!.textContent).toMatch(/\$34,500/)
  })

  it('lists unexplained candidates and says they are not shares', () => {
    show(march)
    fireEvent.click(region().getByRole('button', { name: /Unexplained/ }))
    expect(region().getByText(/do not add up to the row/)).toBeInTheDocument()
    expect(region().getByText('Brokerage IIS')).toBeInTheDocument()
    expect(region().getByText('deposits and withdrawals not entered')).toBeInTheDocument()
  })

  it('renames the group when the family spent beyond income', () => {
    show({ ...march, end: 12_100_000, rows: { saved: -60_000, debtPaid: 22_000, investments: 0, fx: -342_000, property: 0, unexplained: 0 } })
    expect(region().getByText('You took out')).toBeInTheDocument()
    expect(region().getByText('Spent beyond income')).toBeInTheDocument()
  })

  it('shows the neutral moves with their pairs and the early repayment hint', () => {
    show({ ...march, rows: { ...march.rows, moves: 0 }, pairs: [{ kind: 'early', name: 'Mortgage', amount: 300_000 }, { kind: 'accounts', name: '', amount: -300_000 }] })
    expect(region().getByText('plus $300,000 early, from accounts: see below')).toBeInTheDocument()
    fireEvent.click(region().getByRole('button', { name: /Moves inside net worth/ }))
    expect(region().getByText('Early repayment: Mortgage')).toBeInTheDocument()
  })

  it('names the month that cannot be broken down instead of a bridge', () => {
    show({ month: '2026-02', reason: 'no_rate' })
    expect(region().getByText(/February 2026 cannot be explained yet: an exchange rate is missing/)).toBeInTheDocument()
    expect(document.querySelector('.cc-row')).toBeNull()
  })

  it('shows the balances form with one hint to track flows', () => {
    show({ ...march, form: 'balances', rows: { accounts: 45_000, debtPaid: 22_000, fx: -310_000, property: 0 }, candidates: [] })
    expect(region().getByText('Change in accounts')).toBeInTheDocument()
    expect(region().getByText(/track income and expenses/)).toBeInTheDocument()
    expect(region().queryByText(/Unexplained/)).toBeNull()
  })

  it('every number of the sentence equals a row', () => {
    show(march)
    const sentence = document.querySelector('.cc-lead')!.textContent!
    for (const v of ['$255,000', '−$310,000', '$107,000']) expect(sentence).toContain(v)
    const values = [...document.querySelectorAll('.cc-row__value')].map(v => v.textContent!.replace('+', ''))
    expect(values).toEqual(expect.arrayContaining(['−$310,000', '$107,000']))
  })

  it('says a flat month with every sign: your part and the markets that took it back', () => {
    show({ ...march, start: 12_000_000, end: 12_001_000, rows: { saved: 104_000, debtPaid: 0, investments: -2_000, fx: -101_000, property: 0, unexplained: 0 } })
    expect(document.querySelector('.cc-lead')!.textContent).toBe('In March 2026 net worth barely changed: +$1,000. You saved +$104,000 yourselves, prices and rates −$103,000.')
  })

  it('shows the main rate on the exchange-rates row even when it is not the main cause', () => {
    show({ ...march, end: 12_480_000 + 300_000 - 20_000, rows: { saved: 300_000, debtPaid: 0, investments: 0, fx: -20_000, property: 0, unexplained: 0 },
      items: { fx: [{ kind: 'account', name: 'USD deposit', member: 'Ira', currency: 'USD', amount: -20_000, native: 2_500 }] } })
    expect(region().getByRole('button', { name: /Exchange rates/ }).textContent).toContain('USD 92 → 84')
  })

  it('masks every amount in privacy mode, the own-currency balances too', () => {
    stubPrivacyOn()
    renderWithSnapshot(<CapitalBridge change={march} story={changeStory(march)} yard={null} periodName="March 2026" recordPaths={{}} fmt={() => '•••'} />)
    expect([...document.querySelectorAll('.cc-row__value')].every(v => v.textContent!.endsWith('•••'))).toBe(true)
    expect(document.querySelector('.cc-detail')!.textContent).not.toMatch(/34,500|4,250/)
  })

  it('lists the period\'s milestones under the sentence, and none for a gap', () => {
    const year = Array.from({ length: 12 }, (_, i) => `2025-${String(i + 1).padStart(2, '0')}`)
    const { unmount } = show(yearOf(year), null, [loan('2025-09'), { ...loan('2025-11'), kind: 'emergencyFund', level: 6, params: { months: 6 } }])
    const list = region().getByRole('list', { name: 'Milestones' })
    expect(within(list).getAllByRole('listitem').map(i => i.textContent)).toEqual(['September 2025: Car loan paid off.', 'November 2025: Emergency fund: above 6 months of expenses for the first time.'])
    unmount()
    show({ month: '2025-12', reason: 'no_rate' }, null, [loan('2025-09')])
    expect(screen.queryByRole('list', { name: 'Milestones' })).toBeNull()
  })

  it('a one-month period lists its milestones without the month', () => {
    show(march, null, [loan('2026-03')])
    expect(within(region().getByRole('list', { name: 'Milestones' })).getByRole('listitem').textContent).toBe('Car loan paid off.')
  })

  it('shows the latest five and folds the earlier ones', () => {
    const months = ['2020-01', '2021-01', '2022-01', '2023-01', '2024-01', '2025-01', '2026-01']
    show(yearOf(months), null, months.map(loan))
    const list = region().getByRole('list', { name: 'Milestones' })
    expect(within(list).getAllByRole('listitem').map(i => i.textContent!.slice(0, 12))).toEqual(['January 2022', 'January 2023', 'January 2024', 'January 2025', 'January 2026'])
    expect(region().getByText('2 earlier milestones')).toBeInTheDocument()
    expect(region().getByText('January 2020: Car loan paid off.')).not.toBeVisible()
  })

  it('masks a milestone amount in privacy mode', () => {
    stubPrivacyOn()
    show(march, null, [{ ...loan('2026-03'), kind: 'netWorthMark', level: 600_000, params: { amount: 600_000 }, currency: 'USD' }])
    expect(region().getByText('Net worth passed ••• for the first time.')).toBeInTheDocument()
  })
})
