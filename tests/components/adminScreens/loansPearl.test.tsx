// The Loans page on the demo family's loans as the mock-up drew them (today 10.11.2026, the closed month September 2026):
// the family total, the rows, the loan's card, the early payments' effect, the preview of a new one for both
// strategies, the close flow, the viewer, the phone's two screens.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { DataPage } from '../../../src/pages/admin/DataPage'
import { LoansView } from '../../../src/pages/admin/LoansView'
import { resetAuth, setAuth } from '../../../src/lib/authState'
import { jsonResponse, sent, stubApi } from '../../helpers/http'
import { renderAdmin, snapshotClient, stubPrivacyOn } from '../../helpers/render'
import { makeSnapshot } from '../../helpers/snapshot'

const MORTGAGE = { rowid: 1, name: 'Maple Street mortgage', principal: 416000, rate: 6.5, term_months: 360, monthly_payment: 2629.4, issue_date: '2022-09-15', payment_day: 15, currency: 'USD', member: 'Ryan', type: 'mortgage', status: 'active', closed_date: null, secured_by: 'House on Maple Street' as string | null }
const CAR = { rowid: 2, name: 'Car loan', principal: 25000, rate: 7, term_months: 60, monthly_payment: 495.03, issue_date: '2024-02-10', payment_day: 10, currency: 'USD', member: 'Annika', type: 'consumer', status: 'active', closed_date: null, secured_by: null }
const ep = (id: number, payment_date: string, amount: number, strategy: string, extra = {}) => ({ id, loan_name: MORTGAGE.name, payment_date, amount, strategy, new_payment: null, principal_credit: null, notes: null, ...extra })
const EPS = [
  ep(17, '2024-02-20', 5000, 'reduce_payment', { new_payment: 2597.36, principal_credit: 4991.35 }),
  ep(18, '2025-02-08', 6000, 'reduce_term'), ep(19, '2025-08-14', 4000, 'reduce_payment'), ep(20, '2026-02-09', 7500, 'reduce_term'),
]
const HOUSE = { rowid: 1, name: 'House on Maple Street', purchase_date: '2022-09-01', purchase_price: 520000, purchase_currency: 'USD', member: null, valuation_year: 2026, value: 560000, currency: 'USD', notes: null }

const base = makeSnapshot()
const SNAPSHOT = makeSnapshot({
  asOf: { capitalDate: '2026-09-30', closedMonth: '2026-09', openMonths: [], today: '2031-07-03' },
  members: ['Ryan', 'Annika'],
  capital: {
    ...base.capital!, date: '2026-09-30', liabilities: 385453.58,
    loans: [
      { name: MORTGAGE.name, member: 'Ryan', type: 'mortgage', currency: 'USD', rate: 6.5, balance: 372281.53, balanceBase: 372281.53, payment: 2569.75, paymentBase: 2569.75 },
      { name: CAR.name, member: 'Annika', type: 'consumer', currency: 'USD', rate: 7, balance: 13172.05, balanceBase: 13172.05, payment: 495.03, paymentBase: 495.03 },
    ],
  },
  cashflow: { ...base.cashflow, closedMonth: { ...base.cashflow.closedMonth!, month: '2026-09', income: 14080 } },
  health: { composite: null, metrics: { debt_payment_ratio: { value: 21.75, zone: 'green' } } },
})

const stub = (tables: Record<string, unknown[]> = {}, answer = {}) => stubApi({ loans: [MORTGAGE, CAR], loan_early_payments: EPS, real_estate: [HOUSE], ...tables }, { answer: { '/api/snapshot': () => jsonResponse(SNAPSHOT), ...answer } })
const render = (ui = <DataPage screen={LoansView} />) => renderAdmin(ui, { client: snapshotClient(SNAPSHOT), dashboard: true })
/** A fact's row in the loan's card: the label with its note, then the value */
const fact = (label: string) => screen.getByText(label, { selector: 'dt' }).closest('div')!.textContent

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-10T12:00:00Z'))
})
afterEach(() => { vi.useRealTimers(); window.history.replaceState(null, '', '/') })

describe('the Loans page on 10.11.2026', () => {
  it('the list leads with the debt today, the payments a month and what they become; a row gives the share repaid', async () => {
    stub()
    const { container } = render()
    await screen.findByRole('heading', { name: MORTGAGE.name })
    expect(container.querySelector('.ln-total')).toHaveTextContent('Owed on November 10$384,061$3,065 a month, 21.8% of income. From March 2029 it will be $2,570')
    const row = screen.getByRole('button', { name: new RegExp(MORTGAGE.name) })
    expect(row).toHaveTextContent('$371,728')
    expect(row).toHaveTextContent('repaid 11%, until June 2050')
    expect(screen.getByRole('button', { name: /Car loan/ })).toHaveTextContent('$12,333')
  })

  it('one balance per loan: the card, the row and the total agree', async () => {
    stub()
    render()
    await screen.findByRole('heading', { name: MORTGAGE.name })
    expect(screen.getByRole('progressbar', { name: 'Repaid' })).toHaveAttribute('aria-valuetext', '11%')
    expect(screen.getByText('repaid, $44,272 of $416,000')).toBeInTheDocument()
    expect(screen.getByText('Early payments cut off 2 years 3 mo and $68,761 of interest.')).toBeInTheDocument()
    expect(fact('Balance on November 10')).toBe('Balance on November 10$371,728')
    expect(fact('Monthly payment')).toBe('Monthly paymentnext 11/15/2026$2,570')
    expect(fact('Last payment')).toBe('Last payment284 payments left06/15/2050')
    expect(fact('Interest still to pay')).toBe('Interest still to pay$356,283')
  })

  it('the head: one line with the collateral as a link to Real estate, one primary, the menu', async () => {
    stub()
    render()
    const link = await screen.findByRole('link', { name: 'House on Maple Street' })
    expect(link).toHaveAttribute('href', '/real-estate#House%20on%20Maple%20Street')
    expect(link.parentElement).toHaveTextContent('Mortgage, Ryan, 6.5% a year, issued 09/15/2022, collateral: House on Maple Street')
    expect(screen.getByRole('button', { name: 'Early payment' })).toHaveClass('btn--primary')
  })

  it('/loans#<name> opens that loan', async () => {
    stub()
    window.history.replaceState(null, '', `/loans#${encodeURIComponent(CAR.name)}`)
    render()
    expect(await screen.findByRole('heading', { name: CAR.name })).toBeInTheDocument()
    expect(fact('Balance on November 10')).toContain('$12,333')
    expect(screen.queryByText(/^Early payments of/)).toBeNull()
    expect(screen.getByText('none yet')).toBeInTheDocument()
  })

  it('an early payment gives what it reduced and its note; a press opens it with the bank figures', async () => {
    stub()
    render()
    const early = await screen.findByRole('region', { name: 'Early payments' })
    expect(within(early).getAllByRole('listitem').map(r => r.textContent)).toEqual([
      '02/09/2026shorter term$7,500', '08/14/2025lower payment$4,000', '02/08/2025shorter term$6,000', '02/20/2024lower payment$5,000',
    ])
    fireEvent.click(within(early).getByRole('button', { name: 'Edit the early payment of 02/20/2024' }))
    expect(await within(early).findByLabelText(/^New payment/)).toHaveValue('2,597.36')
    expect(within(early).getByLabelText(/^Applied to principal/)).toHaveValue('4,991.35')
  })

  it('privacy mode masks every amount, the list’s tracks keep their shapes', async () => {
    stubPrivacyOn()
    stub()
    const { container } = render()
    await screen.findByRole('heading', { name: MORTGAGE.name })
    for (const sel of ['.ln-list', '.record-top', '.record-pair']) expect(container.querySelector(sel)).not.toHaveTextContent(/\$\d/)
    expect(container.querySelectorAll('.ln-list .progress-track > i')).toHaveLength(2)
  })
})

describe('the early payment previewed in place', () => {
  const open = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'Early payment' }))
    const editor = document.querySelector<HTMLElement>('.ln-editor')!
    fireEvent.change(within(editor).getByLabelText('Date'), { target: { value: '2026-12-14' } })
    fireEvent.change(within(editor).getByLabelText(/^Amount \(/), { target: { value: '5000' } })
    return editor
  }

  it('shows both strategies’ effects side by side, and the primary goes white while it is open', async () => {
    stub()
    render()
    const editor = await open()
    const [term, payment] = within(editor).getAllByRole('radio').map(r => r.closest('label')!)
    expect(term).toHaveTextContent('Reduce termlast payment 09/15/2049instead of 06/15/2050, 9 payments fewerinterest −$17,410')
    expect(payment).toHaveTextContent('Reduce paymentpayment $2,533instead of $2,570, the same terminterest −$3,728')
    // the limit is the balance on the draft's day: after the 15.11 payment, below today's
    expect(within(editor).getByText('Max: 371,172')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Early payment' })).toHaveClass('btn--ghost')
  })

  it('follows the amount and the date', async () => {
    stub()
    render()
    const editor = await open()
    const term = () => within(editor).getAllByRole('radio')[0].closest('label')!
    const before = term().textContent
    fireEvent.change(within(editor).getByLabelText(/^Amount \(/), { target: { value: '10000' } })
    expect(term().textContent).not.toBe(before)
    fireEvent.change(within(editor).getByLabelText('Date'), { target: { value: '' } })
    expect(term()).toHaveTextContent(/^Reduce term$/)
  })

  it('«New payment» only to reduce the payment; saving sends the chosen strategy', async () => {
    const fetchMock = stub({}, { 'POST *': () => jsonResponse({ ok: true }) })
    render()
    const editor = await open()
    expect(within(editor).queryByLabelText(/^New payment/)).toBeNull()
    fireEvent.click(within(editor).getByRole('radio', { name: /^Reduce payment/ }))
    expect(within(editor).getByLabelText(/^New payment/)).toBeInTheDocument()
    expect(within(editor).getByText(/“New payment” and “Applied to principal”/)).toBeInTheDocument()
    fireEvent.click(within(editor).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(sent(fetchMock, 'POST')).toHaveLength(1))
    expect(sent(fetchMock, 'POST')[0].body).toMatchObject({ loan_name: MORTGAGE.name, payment_date: '2026-12-14', amount: 5000, strategy: 'reduce_payment', new_payment: null })
  })

  it('over the limit it is refused with the current message', async () => {
    const fetchMock = stub()
    render()
    const editor = await open()
    fireEvent.change(within(editor).getByLabelText(/^Amount \(/), { target: { value: '371500' } })
    fireEvent.click(within(editor).getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('The amount 371,500 exceeds the balance on the payment date (371,172)')).toBeInTheDocument()
    expect(sent(fetchMock, 'POST')).toHaveLength(0)
  })
})

describe('the loan edited in place', () => {
  it('names the early payments a rename carries', async () => {
    stub()
    render()
    fireEvent.click(await screen.findByRole('button', { name: 'Loan actions' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit loan' }))
    expect(await screen.findByText('The new name goes to the loan’s 4 early payments too')).toBeInTheDocument()
    expect(screen.getByText('Calculated from the amount, rate and term')).toBeInTheDocument()
  })
})

it('the share of income is that of the payments beside it, a loan added after the month was closed included', async () => {
  const added = { ...CAR, rowid: 99, name: 'New loan' }
  stub({ loans: [MORTGAGE, CAR, added] })
  render()
  await screen.findByRole('heading', { name: MORTGAGE.name })
  const [, payment, share] = /\$([\d,]+) a month, ([\d.]+)% of income/.exec(document.querySelector('.ln-total')!.textContent)!
  expect(Number(payment.replace(',', ''))).toBeGreaterThan(3500)
  // $3,065 is 21.8% of the same income
  expect(Number(share)).toBeCloseTo(21.8 * Number(payment.replace(',', '')) / 3065, 0)
})

describe('the close flow', () => {
  // the car loan repaid in full on 20.10.2026: the schedule ends in October
  const repaid = { loan_early_payments: [...EPS, { id: 30, loan_name: CAR.name, payment_date: '2026-10-20', amount: 12778.32, strategy: 'reduce_term', new_payment: null, principal_credit: null, notes: null }] }

  it('offers «Close loan» as the one primary, with the totals in the confirmation, Cancel by default', async () => {
    const fetchMock = stub(repaid, { 'PUT *': () => jsonResponse({ saved: true }) })
    window.history.replaceState(null, '', `/loans#${encodeURIComponent(CAR.name)}`)
    render()
    const close = await screen.findByRole('button', { name: 'Close loan' })
    expect(close).toHaveClass('btn--primary')
    expect(screen.queryByRole('button', { name: 'Early payment' })).toBeNull()
    expect(screen.getByText('The schedule says this loan was repaid on 10/20/2026. Confirm with your bank before closing it.')).toBeInTheDocument()
    expect(screen.getByText('repaid 10/20/2026')).toBeInTheDocument()
    expect(fact('Total paid')).toMatch(/^Total paidof which interest \$3,59\d\$28,61\d$/)
    // the family figures leave it out at once: the debt, the payments, no «then» with one loan still paying
    expect(document.querySelector('.ln-total')).toHaveTextContent(/^Owed on November 10\$371,728\$2,570 a month, 18\.3% of income$/)
    fireEvent.click(close)
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent(/Record the loan as closed on 10\/20\/2026\..*Total paid \$28,61\d, of which interest \$3,59\d\./)
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close loan' }))
    await waitFor(() => expect(sent(fetchMock, 'PUT')).toHaveLength(1))
    expect(sent(fetchMock, 'PUT')[0].body).toEqual({ expectedName: CAR.name, status: 'closed', closed_date: '2026-10-20' })
  })
})

describe('a viewer', () => {
  it('sees no primary, menu, editors, close or reopen', async () => {
    setAuth({ me: { name: 'Robin', rights: { edit: false, manage: false } } })
    try {
      stub()
      render()
      await screen.findByRole('heading', { name: MORTGAGE.name })
      expect(screen.queryByRole('button', { name: 'Early payment' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Loan actions' })).toBeNull()
      expect(screen.queryByRole('button', { name: /^Actions:/ })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Close loan' })).toBeNull()
    } finally { act(() => resetAuth()) }
  })
})

describe('on a phone', () => {
  it('the list is the first screen; a row opens the loan on its own, «← Loans» goes back behind the discard guard', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: /max-width: (640|900)px/.test(query), media: query, addEventListener: () => {}, removeEventListener: () => {} }))
    vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { callback(0); return 1 })
    vi.stubGlobal('scrollTo', () => {})
    try {
      stub()
      render()
      fireEvent.click(await screen.findByRole('button', { name: new RegExp(MORTGAGE.name) }))
      expect(await screen.findByRole('heading', { name: MORTGAGE.name })).toBeInTheDocument()
      expect(screen.getByRole('region', { name: 'Next payments' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Early payment' }))
      fireEvent.change(within(document.querySelector<HTMLElement>('.ln-editor')!).getByLabelText(/^Amount \(/), { target: { value: '5000' } })
      fireEvent.click(screen.getByRole('button', { name: 'Loans' }))
      fireEvent.click(within(await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })).getByRole('button', { name: 'Discard changes' }))
      await waitFor(() => expect(screen.queryByRole('heading', { name: MORTGAGE.name })).toBeNull())
      expect(document.querySelector('.ln-editor')).toBeNull()
    } finally { vi.unstubAllGlobals() }
  })
})
