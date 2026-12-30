// The Real estate page: list + detail, the missing valuation, the equity of a linked property, how it grew, the value by
// year with its editor, privacy, rights and the phone's two screens.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { DataPage } from '../../src/pages/admin/DataPage'
import { EquityGrowth } from '../../src/modules/real-estate/view/EquityGrowth'
import { RealEstateScreen } from '../../src/modules/real-estate/RealEstateScreen'
import type { EquityStep } from '../../src/domain/realEstate'
import { resetAuth, setAuth } from '../../src/lib/authState'
import { jsonResponse, stubApi } from '../helpers/http'
import { renderAdmin, stubPrivacyOn } from '../helpers/render'
import { enterValuation, typeText } from '../helpers/adminScreens'
import { makeSnapshot } from '../helpers/snapshot'

const HOUSE = 'House on Maple Street'
const FLAT = 'Apartment in Leipzig'
const MORTGAGE = 'Maple Street mortgage'
const house = (rowid: number, valuation_year: number, value: number, notes: string | null = null) => ({ rowid, name: HOUSE, purchase_date: '2022-09-15', purchase_price: 520000, purchase_currency: 'USD', member: 'Robin', valuation_year, value, currency: 'USD', notes })
const flat = (rowid: number, valuation_year: number, value: number) => ({ rowid, name: FLAT, purchase_date: '2016-04-01', purchase_price: 216000, purchase_currency: 'EUR', member: 'Noa', valuation_year, value, currency: 'EUR', notes: null })
const ROWS = [house(1, 2022, 520000, 'Agency'), house(2, 2023, 535500), house(3, 2024, 551500), house(4, 2025, 568000), flat(5, 2024, 289000), flat(6, 2025, 299500)]

function snapshot({ linked = true, extra = {} }: { linked?: boolean; extra?: object } = {}) {
  const base = makeSnapshot()
  return {
    ...base,
    members: ['Robin', 'Noa'],
    capitalCoverage: [{ month: '2026-09', assetsKnown: true, liquidKnown: true, capitalKnown: true, missingAccounts: [] }],
    asOf: { ...base.asOf, capitalDate: '2026-09-30', closedMonth: '2026-09' },
    capital: {
      ...base.capital!, date: '2026-09-30', assets: 1144126.78,
      realEstate: [
        { name: HOUSE, member: 'Robin', currency: 'USD', value: 568000, valueBase: 568000 },
        { name: FLAT, member: 'Noa', currency: 'EUR', value: 299500, valueBase: 345093.79 },
      ],
      securedLoans: linked ? [{ name: MORTGAGE, property: HOUSE, currency: 'USD', type: 'mortgage', principal: 416000, issueDate: '2022-09-15', balance: 372281.53, balanceBase: 372281.53 }] : [],
      ...extra,
    },
  }
}

function stub({ rows = ROWS, linked = true, extra = {} }: { rows?: unknown[]; linked?: boolean; extra?: object } = {}) {
  return stubApi({ real_estate: rows as Record<string, unknown>[], members: [{ rowid: 1, name: 'Robin' }, { rowid: 2, name: 'Noa' }], currencies: [{ rowid: 1, code: 'USD' }, { rowid: 2, code: 'EUR' }] },
    { answer: { '/api/snapshot': () => jsonResponse(snapshot({ linked, extra })) } })
}

const render = () => renderAdmin(<DataPage screen={RealEstateScreen} />)
const rowOf = (name: string) => screen.getByRole('button', { name: new RegExp(`^${name}`) })
const card = (title: string) => within(screen.getByRole('region', { name: title }))
/** A fact's row in the property's top card, its note included */
const fact = (label: string) => screen.getByText(label, { selector: 'dt *, dt' }).closest('.fact-list > div')?.textContent
const years = () => [...document.querySelectorAll('.bar-list__row')].map(r => r.textContent)
/** The page once the snapshot came: the total over the list is drawn from it */
const ready = async () => { await screen.findByText(/^Value for \d{4}$/); await waitFor(() => expect(document.querySelector('.acc-group__hd .num')?.textContent).toMatch(/\$|•/)) }

afterEach(() => { window.history.replaceState(null, '', '/'); vi.unstubAllGlobals() })

describe('Real estate: the list', () => {
  it('sorts by value; under the name the owner and the equity, or that there is no loan', async () => {
    stub()
    render()
    await ready()
    const rows = screen.getAllByRole('button', { name: /House on Maple Street|Apartment in Leipzig/ }).filter(b => b.classList.contains('side-list__item'))
    expect(rows.map(r => r.querySelector('.record-row__name')!.textContent)).toEqual([HOUSE, FLAT])
    expect(rows[0]).toHaveTextContent('Robin, equity $195,718')
    expect(rows[1]).toHaveTextContent('Noa, no loan')
    expect(rows[0]).toHaveAttribute('aria-current', 'true')
  })

  it('/real-estate#<name> opens that property', async () => {
    stub()
    window.history.replaceState(null, '', `/real-estate#${encodeURIComponent(FLAT)}`)
    render()
    expect(await screen.findByRole('heading', { name: FLAT })).toBeInTheDocument()
    expect(rowOf(FLAT)).toHaveAttribute('aria-current', 'true')
  })
})

describe('Real estate: the head and the top card', () => {
  it('a valuation older than the closed month says so, with the primary for the year', async () => {
    stub()
    render()
    await ready()
    expect(screen.getByText('No value for 2026 yet. We use the 2025 one.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enter the 2026 value' })).toHaveClass('btn--primary')
  })

  it('a valuation of the closed month\'s year: no notice, a quiet button that names no year before the next one begins', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-27T12:00:00Z'))
    onTestFinished(() => { vi.useRealTimers() })
    stub({ rows: [...ROWS, house(7, 2026, 580000)] })
    render()
    await ready()
    expect(screen.queryByText(/No value for 2026/)).toBeNull()
    expect(screen.queryByRole('button', { name: /^Enter the/ })).toBeNull()
    const add = screen.getByRole('button', { name: 'Enter a value' })
    expect(add).toHaveClass('btn--ghost')
    fireEvent.click(add)
    expect(screen.getByRole('textbox', { name: 'Year' })).toHaveValue('')
  })

  it('the value with its change since purchase; a foreign property also in the base currency at the rate', async () => {
    stub()
    render()
    await ready()
    expect(screen.getByRole('region', { name: '$568,000' })).toBeInTheDocument()
    expect(screen.getByText('+$48,000 since purchase, +9.2%')).toBeInTheDocument()
    fireEvent.click(rowOf(FLAT))
    expect(await screen.findByText('≈ $345,094 at the rate of 09/30/2026')).toBeInTheDocument()
    expect(fact('Purchase price')).toContain('€216,000')
  })

  it('a linked property: the share owned as a bar, the debt with the loan linked', async () => {
    stub()
    render()
    await ready()
    expect(screen.getByRole('progressbar', { name: 'Equity' })).toHaveAttribute('aria-valuetext', '34.5%')
    expect(fact('Left on the mortgage')).toContain('$372,282')
    expect(screen.getByRole('link', { name: 'Open the loan' })).toHaveAttribute('href', `/loans#${encodeURIComponent(MORTGAGE)}`)
    fireEvent.click(rowOf(FLAT))
    await screen.findByRole('heading', { name: FLAT })
    expect(screen.queryByRole('progressbar', { name: 'Equity' })).toBeNull()
  })

  it('a linked loan that is not a mortgage is called a loan', async () => {
    stub({ extra: { securedLoans: [{ name: 'Home equity line', property: HOUSE, currency: 'USD', type: 'consumer', principal: 50000, issueDate: '2024-03-01', balance: 40000, balanceBase: 40000 }] } })
    render()
    await ready()
    expect(fact('Left on the loan')).toContain('$40,000')
    expect(rowOf(HOUSE)).toHaveTextContent('equity $528,000')
  })

  it('the «···» menu points to the linked loan, or to the loan form when unlinked', async () => {
    stub()
    render()
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Property actions' }))
    expect(screen.getAllByRole('menuitem').map(m => m.textContent)).toEqual(['Edit property', `Loan: ${MORTGAGE}`, 'Delete property'])
    fireEvent.keyDown(screen.getAllByRole('menuitem')[0], { key: 'Escape' })
    fireEvent.click(rowOf(FLAT))
    await screen.findByRole('heading', { name: FLAT })
    fireEvent.click(screen.getByRole('button', { name: 'Property actions' }))
    expect(screen.getAllByRole('menuitem').map(m => m.textContent)).toEqual(['Edit property', 'Link a mortgage: in the loan’s form on Loans', 'Delete property'])
  })

  it('a viewer sees the figures but no primary, menu or row menus', async () => {
    setAuth({ me: { name: 'Robin', rights: { edit: false, manage: false } } })
    try {
      stub()
      render()
      await ready()
      expect(screen.queryByRole('button', { name: /^Enter the/ })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Property actions' })).toBeNull()
      expect(screen.queryByRole('button', { name: /^Actions:/ })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Edit the 2025 value' })).toBeNull()
      expect(years()[0]).toContain('$568,000')
    } finally { act(() => resetAuth()) }
  })

  it('privacy mode masks the list, the top card, how the equity grew and the value by year', async () => {
    stubPrivacyOn()
    stub()
    renderAdmin(<DataPage screen={RealEstateScreen} />, { dashboard: true })
    await ready()
    const page = document.querySelector('.admin-split') as HTMLElement
    expect(page).not.toHaveTextContent(/568,000|195,718|372,282|104,000|48,000|16,500|520,000|\$/)
    expect(fact('Now')).toContain('•••')
  })
})

describe('Real estate: a property still at its purchase price', () => {
  it('says the price is unchanged; the equity grew by the repayments alone', async () => {
    stub({ rows: [house(1, 2022, 520000)], extra: { realEstate: [{ name: HOUSE, member: 'Robin', currency: 'USD', value: 520000, valueBase: 520000 }] } })
    render()
    await ready()
    expect(screen.getByText('The purchase price, unchanged since')).toBeInTheDocument()
    expect(card('How the equity grew').getAllByRole('term').map(d => d.textContent)).toEqual(['At purchase, 09/15/2022', 'Mortgage repaid', 'Now'])
    expect(years()).toEqual([expect.stringContaining('purchase price')])
  })
  it('without a loan the purchase stands beside the value', async () => {
    stub({ rows: [house(1, 2022, 520000)], linked: false })
    render()
    await ready()
    expect(fact('Purchase price')).toContain('$520,000')
    expect(screen.queryByRole('region', { name: 'How the equity grew' })).toBeNull()
  })
})

describe('Real estate: how the equity grew', () => {
  it('the house: purchase, value change, repaid, now; none for Leipzig', async () => {
    stub()
    render()
    await ready()
    const grew = card('How the equity grew')
    expect(grew.getAllByRole('term').map(d => d.textContent)).toEqual(['At purchase, 09/15/2022', 'The property rose in value', 'Mortgage repaid', 'Now'])
    expect(grew.getAllByRole('definition').map(d => d.textContent)).toEqual(['$104,000', '+$48,000', '+$43,718', '$195,718'])
    fireEvent.click(rowOf(FLAT))
    await screen.findByRole('heading', { name: FLAT })
    expect(screen.queryByRole('region', { name: 'How the equity grew' })).toBeNull()
  })

  it('a later loan and a fallen value are subtracted; several loans are named', () => {
    const steps: EquityStep[] = [
      { kind: 'start', date: '2022-01-01', amount: 100, noLoan: true },
      { kind: 'borrowed', loan: 'Loan', date: '2023-01-01', amount: -40 },
      { kind: 'value', from: 100, to: 80, amount: -20 },
      { kind: 'repaid', loan: 'Loan', from: 40, to: 30, amount: 10 },
      { kind: 'repaid', loan: 'Line', from: 5, to: 5, amount: 0 },
      { kind: 'end', amount: 50 },
    ]
    renderAdmin(<EquityGrowth steps={steps} currency="USD" mortgage={false} />)
    expect(screen.getAllByRole('definition').map(d => d.textContent)).toEqual(['$100', '−$40', '−$20', '+$10', '$50'])
    expect(screen.getByText('The property fell in value')).toBeInTheDocument()
    expect(screen.getByText('no loan recorded')).toBeInTheDocument()
    expect(screen.getByText('Repaid: Loan')).toBeInTheDocument()
  })

  it('a loan in another currency hides the card but keeps the equity in the base currency', async () => {
    stub({ extra: { securedLoans: [{ name: MORTGAGE, property: HOUSE, currency: 'EUR', type: 'mortgage', principal: 380000, issueDate: '2022-09-15', balance: 320000, balanceBase: 368800 }] } })
    render()
    await ready()
    expect(rowOf(HOUSE)).toHaveTextContent('equity $199,200')
    expect(screen.queryByRole('region', { name: 'How the equity grew' })).toBeNull()
  })
})

describe('Real estate: the value by year and the editor', () => {
  it('newest first with the change in percent; the first equal to the price says so', async () => {
    stub()
    render()
    await ready()
    expect(years().map(r => r!.slice(0, 4))).toEqual(['2025', '2024', '2023', '2022'])
    expect(years()[0]).toContain('+3%')
    expect(years()[3]).toContain('purchase price')
  })

  it('a press on a year opens its editor with the note, in place of the row', async () => {
    stub()
    render()
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Edit the 2022 value' }))
    expect(await screen.findByRole('textbox', { name: 'Note' })).toHaveValue('Agency')
    expect(years()).toHaveLength(3)
  })

  it('the new valuation: the year prefilled, the last one as placeholder, the live comparison; the primary goes quiet', async () => {
    stub()
    render()
    await ready()
    await enterValuation()
    expect(screen.getByRole('textbox', { name: 'Year' })).toHaveValue('2026')
    const value = screen.getByRole('textbox', { name: 'Value (USD)' })
    expect(value).toHaveAttribute('placeholder', '568,000')
    expect(screen.getByRole('combobox', { name: 'Currency' })).toHaveValue('USD')
    expect(screen.getByText('the last value, 2025: $568,000')).toBeInTheDocument()
    typeText(value, '585000')
    expect(screen.getByText('vs 2025: +$17,000 +3%; since purchase +$65,000')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Enter the 2026 value' })).toHaveClass('btn--ghost')
  })

  it('edit property names how many valuations change and sends one update', async () => {
    const fetchMock = stub()
    fetchMock.answer({ 'POST /api/real-estate/update': () => jsonResponse({ saved: true }) })
    render()
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Property actions' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit property' }))
    expect(screen.getByText('Changes all 4 yearly value entries of the property at once')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), { target: { value: 'Maple House' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([url]) => url === '/api/real-estate/update')).toBe(true))
  })
})

describe('Real estate on a phone', () => {
  const phone = () => {
    vi.stubGlobal('innerWidth', 390)
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: /max-width: (900|640)px/.test(query), media: query, addEventListener: () => {}, removeEventListener: () => {} }))
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { callback(0); return 1 })
    vi.stubGlobal('scrollTo', vi.fn())
  }

  it('the list first without a selected row; a row opens the property with «← Real estate», back asks before dropping an edit', async () => {
    phone()
    stub()
    render()
    await screen.findByText('$913,094')
    expect(screen.queryByRole('heading', { name: HOUSE })).toBeNull()
    expect(rowOf(HOUSE)).not.toHaveAttribute('aria-current')
    fireEvent.click(rowOf(HOUSE))
    expect(await screen.findByRole('heading', { name: HOUSE })).toBeInTheDocument()
    await enterValuation()
    typeText(screen.getByRole('textbox', { name: 'Value (USD)' }), '585000')
    fireEvent.click(screen.getByRole('button', { name: 'Real estate' }))
    const question = await screen.findByRole('dialog', { name: 'Discard unsaved changes?' })
    fireEvent.click(within(question).getByRole('button', { name: 'Discard changes' }))
    await waitFor(() => expect(screen.queryByRole('heading', { name: HOUSE })).toBeNull())
  })
})

describe('Real estate: incomplete totals', () => {
  it('keeps missing conversions unknown while preserving own-currency valuations', async () => {
    const values = [{ name: HOUSE, member: 'Robin', currency: 'EUR', value: 9122000, valueBase: null }, { name: FLAT, member: 'Noa', currency: 'EUR', value: 16078500, valueBase: null }]
    stub({ rows: [flat(1, 2025, 9122000), { ...flat(2, 2025, 16078500), name: HOUSE }], extra: { realEstate: values } })
    renderAdmin(<DataPage screen={RealEstateScreen} />)
    expect(await screen.findByText(/no exchange rate to convert/i)).toBeInTheDocument()
    expect(rowOf(HOUSE)).toHaveTextContent('€16,078,500')
    expect(rowOf(FLAT)).toHaveTextContent('€9,122,000')
  })
  it('explains a property absent from the closed snapshot without claiming a missing rate', async () => {
    stub({ extra: { realEstate: [{ name: HOUSE, member: 'Robin', currency: 'USD', value: 568000, valueBase: 568000 }] } })
    render()
    expect(await screen.findByText(/not in net worth yet/i)).toBeInTheDocument()
    expect(screen.queryByText(/no exchange rate to convert/i)).toBeNull()
    expect(rowOf(FLAT)).toHaveTextContent('€299,500')
  })
})

describe('Real estate: privacy and a missing snapshot', () => {
  it('keeps unknown totals and their explanations safe in privacy mode', async () => {
    stubPrivacyOn()
    stub({ extra: { realEstate: [{ name: HOUSE, member: 'Robin', currency: 'USD', value: 568000, valueBase: 568000 }, { name: FLAT, member: 'Noa', currency: 'EUR', value: 9122000, valueBase: null }] } })
    renderAdmin(<DataPage screen={RealEstateScreen} />, { dashboard: true })
    expect(await screen.findByText(/no exchange rate to convert/i)).toBeInTheDocument()
    const page = document.querySelector('.admin-split') as HTMLElement
    expect(page).not.toHaveTextContent(/568,000|9,122,000|1,144,127/)
    expect(page.innerHTML).not.toMatch(/568,000|9,122,000|1,144,127/)
  })
  it('explains a missing snapshot without calling it a conversion error', async () => {
    const data = { ...snapshot(), capital: null, capitalCoverage: [] }
    stubApi({ real_estate: ROWS, members: [], currencies: [] }, { answer: { '/api/snapshot': () => jsonResponse(data) } })
    render()
    expect(await screen.findByText(/not in net worth yet/i)).toBeInTheDocument()
    expect(screen.queryByText(/no exchange rate to convert/i)).toBeNull()
    expect(rowOf(FLAT)).toHaveTextContent('€299,500')
  })
  it('does not invent a conversion error for an empty list', async () => {
    stub({ rows: [], extra: { realEstate: [] } })
    render()
    expect(await screen.findByText('No properties yet')).toBeInTheDocument()
    expect(screen.queryByText(/no exchange rate to convert/i)).toBeNull()
  })
})

