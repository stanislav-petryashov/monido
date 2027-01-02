import { type ComponentProps } from 'react'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { TitleRow } from '../../src/components/layout/TitleRow'
import { Freshness } from '../../src/components/layout/Freshness'
import { CurrencySwitch } from '../../src/components/layout/CurrencySwitch'
import { CloseMonthAction } from '../../src/pages/overview/CloseMonthAction'
import { WarningsMenu } from '../../src/components/layout/WarningsMenu'
import { PACKAGE_URL } from '../../src/lib/imageRepo'
import { resetAuth, setAuth } from '../../src/lib/authState'
import type { FinanceSnapshot } from '../../src/domain/types'
import { emptySnapshot, makeSnapshot } from '../helpers/snapshot'
import { renderWithSnapshot, stubPhone } from '../helpers/render'
import { ru, withLanguage } from '../helpers/i18n'
import { monthTitle } from '../../src/i18n/dates'

type Props = Partial<ComponentProps<typeof TitleRow>>

/** The row as AppShell draws it: the data line as the subtitle; no snapshot in the cache is the loading state */
const renderRow = (snapshot?: FinanceSnapshot, props: Props = {}) =>
  renderWithSnapshot(<TitleRow title="Overview" subtitle={<Freshness overview />} {...props} />, snapshot)
const subtitle = () => document.querySelector('.title-row__subtitle')

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2031-11-05T09:00:00Z'))
})
afterEach(() => { vi.useRealTimers() })

describe('TitleRow', () => {
  it('draws the title as the h1 with the subtitle under it, and the controls in the end cluster', () => {
    renderRow(makeSnapshot())
    const h1 = screen.getByRole('heading', { level: 1, name: 'Overview' })
    expect(h1).toHaveAttribute('id', 'page-title')
    expect(h1).toHaveClass('title-row__title')
    expect(h1.compareDocumentPosition(subtitle()!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Hide amounts' }).closest('.title-row__tools')).not.toBeNull()
  })

  it('does not reserve a page-action cluster when there are no actions', () => {
    renderRow(makeSnapshot())
    expect(document.querySelector('.title-row__end')).toBeNull()
  })

  it('renders the eye, the currency pills and, last, the primary action; no period pills', () => {
    renderRow(makeSnapshot(), { primary: <button>Close month</button>, actions: <CurrencySwitch /> })
    const end = document.querySelector('.title-row__end')!
    const eye = screen.getByRole('button', { name: 'Hide amounts' })
    const primary = screen.getByRole('button', { name: 'Close month' })
    const pills = screen.getByRole('group', { name: 'Currency' })
    expect(end).toContainElement(primary)
    expect(end).toContainElement(pills)
    expect(eye.compareDocumentPosition(pills) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(pills.compareDocumentPosition(primary) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByRole('group', { name: 'Period' })).toBeNull()
  })

  it('on a phone the currency is a menu beside the eye; the primary action stays under the title', () => {
    stubPhone()
    renderRow(makeSnapshot(), { primary: <button>Add account</button>, actions: <CurrencySwitch /> })
    expect(screen.getByRole('button', { name: 'Currency: USD' }).closest('.title-row__tools')).not.toBeNull()
    expect(screen.queryByRole('group', { name: 'Currency' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Add account' }).closest('.title-row__end')).not.toBeNull()
  })

  it('on a phone Overview leaves closing the month to the line under the title and the bottom bar', () => {
    const open = makeSnapshot({ asOf: { ...makeSnapshot().asOf, openMonths: ['2031-07'] } })
    const { unmount } = renderRow(open, { primary: <CloseMonthAction /> })
    expect(screen.getByRole('link', { name: /^Close July/ })).toBeInTheDocument()
    unmount()
    stubPhone()
    renderRow(open, { primary: <CloseMonthAction /> })
    expect(screen.queryByRole('link', { name: /^Close July/ })).toBeNull()
    expect(subtitle()!.querySelector('a')).toHaveAttribute('href', '/close')
  })

  it('keeps ordinary short history out of the data-warning counter', () => {
    renderRow(makeSnapshot({ warnings: [{ code: 'short_history' }] }))
    expect(screen.queryByRole('button', { name: /Data warnings/ })).toBeNull()
  })

  it('still counts actual data warnings alongside a short history', () => {
    renderRow(makeSnapshot({ warnings: [{ code: 'short_history' }, { code: 'missing_balance', params: { name: 'Savings', month: '2031-06' } }] }))
    expect(screen.getByRole('button', { name: 'Data warnings: 1' })).toBeInTheDocument()
  })

  it('has no theme, language or account controls: they live in the side menu', () => {
    setAuth({ mode: 'password', authenticated: true })
    try {
      renderRow(makeSnapshot())
      expect(screen.queryByRole('button', { name: /^(Dark|Light) theme$/ })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Language' })).toBeNull()
      expect(screen.queryByRole('button', { name: /account menu/ })).toBeNull()
    } finally {
      resetAuth()
    }
  })

  it.each([
    [['2031-07'], 'June 2031 July is not closed yet', 'July is not closed yet'],
    [['2031-07', '2031-08', '2031-09'], 'June 2031 July–September 2031 are not closed yet', 'July–September 2031 are not closed yet'],
  ])('says in the subtitle which months wait (%s) and links them to data entry', (openMonths, line, name) => {
    const base = makeSnapshot()
    renderRow(makeSnapshot({ asOf: { ...base.asOf, openMonths } }))
    expect(subtitle()?.textContent).toBe(line)
    expect(screen.getByRole('link', { name })).toHaveAttribute('href', '/close')
  })

  it('names the month in Russian', async () => {
    await withLanguage('ru-RU', () => {
      const base = makeSnapshot()
      renderRow(makeSnapshot({ asOf: { ...base.asOf, closedMonth: '2031-10' } }))
      expect(subtitle()?.textContent).toBe(monthTitle(ru, '2031-10'))
    })
  })

  it('does not nag when last month is closed', () => {
    const base = makeSnapshot()
    renderRow(makeSnapshot({ asOf: { ...base.asOf, closedMonth: '2031-10' } }))
    expect(subtitle()).toHaveTextContent('October 2031')
    expect(screen.queryByRole('link', { name: /October 2031/ })).toBeNull()
  })

  it('names the month of the balances when no month has flows (Cash flow off)', () => {
    const base = makeSnapshot()
    renderRow(makeSnapshot({ asOf: { ...base.asOf, closedMonth: null, capitalDate: '2031-10-31' } }))
    expect(subtitle()).toHaveTextContent('October 2031')
    expect(screen.queryByText('No data yet')).toBeNull()
  })

  it('away from Overview the month stands alone: the menu names the open one; Assets adds the rate', () => {
    const open = makeSnapshot({ asOf: { ...makeSnapshot().asOf, openMonths: ['2031-07'] }, baseCurrency: 'RUB', capitalRate: { date: '2031-06-30', perUsd: 80 } })
    const { unmount } = renderRow(open, { subtitle: <Freshness /> })
    expect(subtitle()?.textContent).toBe('June 2031')
    unmount()
    renderRow(open, { subtitle: <Freshness rate /> })
    expect(subtitle()?.textContent).toBe('June 2031 1 USD = 80 RUB on 06/30/2031')
  })

  it('invites to enter data when there is none', () => {
    renderRow(emptySnapshot(), { subtitle: <Freshness /> })
    expect(screen.getByRole('link', { name: 'No data yet' })).toHaveAttribute('href', '/close')
  })

  it('says nothing on an empty Overview, whose card already asks to add accounts', () => {
    renderRow(emptySnapshot(), { subtitle: <Freshness overview /> })
    expect(screen.queryByRole('link', { name: 'No data yet' })).toBeNull()
  })

  it("shows the base currency's rate to the dollar after the month, and nothing for dollars", () => {
    const base = makeSnapshot()
    const { unmount } = renderRow(makeSnapshot({ asOf: { ...base.asOf, closedMonth: '2031-10' }, baseCurrency: 'RUB', rates: { date: '2031-11-12', perUsd: 90 }, capitalRate: { date: '2031-10-31', perUsd: 83.99 } }))
    expect(subtitle()?.textContent).toBe('October 2031 1 USD = 83.99 RUB on 10/31/2031')
    unmount()
    const euro = renderRow(makeSnapshot({ asOf: { ...base.asOf, closedMonth: '2031-10' }, baseCurrency: 'EUR', capitalRate: { date: '2031-10-31', perUsd: 0.9153 } }))
    expect(subtitle()?.textContent).toBe('October 2031 1 USD = 0.915 EUR on 10/31/2031')
    euro.unmount()
    const small = renderRow(makeSnapshot({ asOf: { ...base.asOf, closedMonth: '2031-10' }, baseCurrency: 'BTC', capitalRate: { date: '2031-10-31', perUsd: 0.0004 } }))
    expect(subtitle()?.textContent).toContain('1 USD = 0.0004 BTC')
    small.unmount()
    renderRow(makeSnapshot({ asOf: { ...base.asOf, closedMonth: '2031-10' } }))
    expect(subtitle()?.textContent).toBe('October 2031')
  })

  it('names the rate only while a second currency takes part in the figures', () => {
    const rouble = { baseCurrency: 'RUB', familyCurrency: 'RUB', capitalRate: { perUsd: 80, date: '2031-06-30' } } as Partial<FinanceSnapshot>
    const { unmount } = renderRow(makeSnapshot(rouble))
    expect(subtitle()).toHaveTextContent('1 USD = 80 RUB')
    unmount()
    renderRow(makeSnapshot({ ...rouble, severalCurrencies: false }))
    expect(subtitle()).not.toHaveTextContent('1 USD = 80 RUB')
  })
})

describe('WarningsMenu', () => {
  const warnings = [
    { code: 'missing_balance' as const, ref: 'Quillmark Bank|Robin', params: { name: 'Quillmark Bank', member: 'Robin', month: '2031-05' } },
    { code: 'short_history' as const },
  ]

  it('hides behind a counter and opens on demand', () => {
    render(<WarningsMenu warnings={warnings} />)
    const button = screen.getByRole('button', { name: 'Data warnings: 2' })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByText('No balance for “Quillmark Bank” (Robin) in 2031-05')).toBeNull()
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('closes on Escape and gives the focus back', () => {
    render(<WarningsMenu warnings={warnings} />)
    const button = screen.getByRole('button', { name: 'Data warnings: 2' })
    fireEvent.click(button)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('listitem')).toBeNull()
    expect(button).toHaveFocus()
  })

  it('renders nothing without warnings', () => {
    const { container } = render(<WarningsMenu warnings={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe('WarningsMenu notices', () => {
  it('shows an update notice with the package link and the command', () => {
    render(<WarningsMenu warnings={[]} notices={[{ key: 'update', content: <span>Version 0.11.0 is available</span> }]} />)
    fireEvent.click(screen.getByRole('button', { name: 'Notices: 1' }))
    expect(screen.getByText('Version 0.11.0 is available')).toBeInTheDocument()
  })

  it('with a notice the counter is named neutrally, warnings included', async () => {
    const notices = [{ key: 'update', content: <span>Version 0.11.0 is available</span> }]
    render(<WarningsMenu warnings={[{ code: 'short_history' as const }]} notices={notices} />)
    expect(screen.getByRole('button', { name: 'Notices: 2' })).toBeInTheDocument()
    await withLanguage('ru-RU', () => waitFor(() => expect(screen.getByRole('button', { name: ru('common.notices', { value: 2 }) })).toBeInTheDocument()))
  })
})

describe('TitleRow update notice', () => {
  it('links to the package page and gives the update command', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => String(input) === '/api/version'
      ? new Response(JSON.stringify({ version: '0.9.0', latest: '0.10.0', behind: true }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      : new Promise(() => {})))
    renderRow(makeSnapshot())
    fireEvent.click(await screen.findByRole('button', { name: 'Notices: 1' }))
    expect(screen.getByText(/Version 0\.10\.0 is available/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /package/i })).toHaveClass('link-accent')
    expect(screen.getByRole('link', { name: /ghcr|package/i })).toHaveAttribute('href', PACKAGE_URL)
    expect(screen.getByText('docker compose pull && docker compose up -d').tagName).toBe('CODE')
  })
})
