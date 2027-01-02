import { CategoriesLead } from '../../../src/modules/cashflow/CategoriesLead'
import { fireEvent, screen, within } from '@testing-library/react'
import { CashFlow } from '../../../src/pages/CashFlow'
import { OverviewNetCard } from '../../../src/modules/cashflow/OverviewNetCard'
import { SplitAction } from '../../../src/pages/cashflow/TitleParts'
import { resetAuth, setAuth } from '../../../src/lib/authState'
import type { FinanceSnapshot } from '../../../src/domain/types'
import { demoFamilyData } from '../../helpers/demoFamily'
import { renderWithSnapshot, stubPrivacyOn, stubSnapshotFetch } from '../../helpers/render'

vi.mock('../../../src/components/charts/echarts', () => import('../../helpers/echartsStub'))
vi.mock('echarts-for-react/lib/core', () => import('../../helpers/echartsStub'))

const { snapshot, rows, build } = await demoFamilyData()

beforeEach(() => { stubSnapshotFetch(); window.history.replaceState({}, '', '/cashflow') })
afterEach(() => { resetAuth(); window.history.replaceState({}, '', '/') })

const facts = () => [...document.querySelectorAll('.side-split__side .fact-list > div')].map(k => k.textContent)
const hit = (month: string) => document.querySelector<SVGRectElement>(`.cf-months__hit[aria-label^="${month}"]`) ?? (() => { throw new Error(`no column ${month}`) })()
const since = (month: string): FinanceSnapshot => ({ ...snapshot, cashflow: { ...snapshot.cashflow, rows: snapshot.cashflow.rows.filter(r => r.month >= month) } })
const allSplit = (s: FinanceSnapshot): FinanceSnapshot => {
  const split = (m: FinanceSnapshot['spending']['months'][number]) => ({ ...m, unallocatedBase: 0 })
  return { ...s, spending: { ...s.spending, months: s.spending.months.map(split) }, income: { months: s.income.months.map(split) } }
}

describe('a period with months missing', () => {
  it('a period whose months are not all recorded says how many are; a full one says nothing', async () => {
    const gap: FinanceSnapshot = { ...snapshot, cashflow: { ...snapshot.cashflow, rows: snapshot.cashflow.rows.filter(r => !['2026-06', '2026-07', '2026-08'].includes(r.month)) } }
    window.history.replaceState({}, '', '/cashflow?p=year')
    renderWithSnapshot(<CashFlow />, gap)
    expect(await screen.findByText('Income and expenses recorded for 9 of 12 months')).toBeInTheDocument()
  })

  it('a period with every month recorded says nothing about it', async () => {
    window.history.replaceState({}, '', '/cashflow?p=year')
    renderWithSnapshot(<CashFlow />, snapshot)
    await screen.findAllByText('Came in')
    expect(screen.queryByText(/Income and expenses recorded for/)).toBeNull()
  })
})

describe('the period', () => {
  it('a month picked on the chart and with ‹ moves every figure; › stops at the last closed month', () => {
    renderWithSnapshot(<CashFlow />, snapshot)
    const later = screen.getByRole('button', { name: 'Month later' })
    expect(later).toBeDisabled()
    expect(later).toHaveAttribute('title', 'October 2026 is not closed yet')
    fireEvent.click(hit('July 2026'))
    expect(window.location.search).toBe('?m=2026-07')
    expect(document.querySelector('.cf-over > strong')).toHaveTextContent('$528')
    fireEvent.click(screen.getByRole('button', { name: 'Month earlier' }))
    expect(document.querySelector('.cf-period__range')!.textContent).toBe('June 2026')
    expect(facts()[0]).toMatch(/^Came in.*\$14,090$/)
    fireEvent.click(screen.getByRole('button', { name: '3 months' }))
    expect(screen.getByText('April–June 2026')).toBeInTheDocument()
  })

  it('one closed month: its figures and when the chart appears, no chart and no steps', () => {
    renderWithSnapshot(<CashFlow />, since('2026-09'))
    expect(facts()[0]).toBe('Came in$14,093')
    expect(document.querySelector('.cf-months')).toBeNull()
    expect(screen.getByText('The chart by month appears once you close October.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Month earlier' })).toBeNull()
  })

  it('the first month of a longer history has no chart of one point, and the steps lead on', () => {
    window.history.replaceState({}, '', `/cashflow?m=${snapshot.cashflow.rows.map(r => r.month).sort()[0]}`)
    renderWithSnapshot(<CashFlow />, snapshot)
    expect(document.querySelector('.cf-months')).toBeNull()
    expect(screen.queryByText(/^The chart by month appears/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Month later' })).toBeEnabled()
  })

  it('a month with a row without a rate is a gap: no line through it, dashes in its name; the page still opens', () => {
    const victim = rows.cashflow.find(r => r.date.startsWith('2026-08') && r.active_income > 0)!
    const s = build({ ...rows, cashflow: [...rows.cashflow.map(r => (r === victim ? { ...r, currency: 'XYZ' } : r)),
      { ...victim, bank: 'Odd', currency: 'XYZ', date: '2026-09-01' }] })
    renderWithSnapshot(<CashFlow />, s)
    expect(hit('August 2026')).toHaveAttribute('aria-label', expect.stringContaining('—'))
    for (const path of document.querySelectorAll('.cf-months path')) expect(path.getAttribute('d')).not.toMatch(/NaN/)
    // thirteen months to September, August and September unknown: the line has eleven points
    expect(document.querySelector('.cf-months__income')!.getAttribute('d')!.match(/[ML]/g)).toHaveLength(11)
    expect(facts()).toEqual([])
  })

  it('Overview: a month of the twelve without a rate leaves the total and its savings rate unknown together', () => {
    const victim = rows.cashflow.find(r => r.date.startsWith('2026-08') && r.active_income > 0)!
    const s = build({ ...rows, cashflow: rows.cashflow.map(r => (r === victim ? { ...r, currency: 'XYZ' } : r)) })
    const { container } = renderWithSnapshot(<OverviewNetCard />, s)
    expect(container.querySelector('.net-card__value')).toHaveTextContent('—')
    expect(container.querySelector('.overview-card-meta')).toHaveTextContent('—')
    document.body.innerHTML = ''
    const full = renderWithSnapshot(<OverviewNetCard />, snapshot).container
    expect(full.querySelector('.overview-card-meta')).not.toHaveTextContent('—')
  })

  it('names the month that overspent most; the columns name their months', () => {
    renderWithSnapshot(<CashFlow />, snapshot)
    expect(screen.getByText('In June spending exceeded income the most, by $3,862.')).toBeInTheDocument()
    expect(hit('September 2026')).toHaveAccessibleName('September 2026: income $14,093, expenses $10,509, saved $3,584')
    expect(hit('September 2026')).toHaveAttribute('aria-pressed', 'true')
  })

  it('the scale starts at zero', () => {
    renderWithSnapshot(<CashFlow />, snapshot)
    expect([...document.querySelectorAll('.cf-months__t')][0]).toHaveTextContent('$0')
  })

  it('under the chart are the sums of the month under the pointer or in focus, else of the last one', () => {
    const { container } = renderWithSnapshot(<CashFlow />, snapshot)
    const key = () => container.querySelector('.chart-key')!.textContent
    const last = key()
    expect(last).toMatch(/^September 2026income \$[\d,]+expenses \$[\d,]+$/)
    fireEvent.pointerEnter(hit('July 2026'))
    expect(key()).toMatch(/^July 2026income \$/)
    fireEvent.pointerLeave(hit('July 2026'))
    expect(key()).toBe(last)
    fireEvent.focus(hit('August 2026'))
    expect(key()).toMatch(/^August 2026income \$/)
    fireEvent.pointerEnter(hit('July 2026'))
    fireEvent.pointerLeave(hit('July 2026'))
    expect(key()).toMatch(/^August 2026income \$/)
    fireEvent.blur(hit('August 2026'))
    expect(key()).toBe(last)
  })

  it('privacy masks the chart labels and the column titles', () => {
    stubPrivacyOn()
    const { container } = renderWithSnapshot(<CashFlow />, snapshot)
    const chart = within(container.querySelector<HTMLElement>('.cf-months')!)
    expect(container.querySelector('.cf-months')!.textContent).not.toMatch(/\d[\d,.]*\s?\$|\$\s?\d/)
    expect(hit('September 2026')).toHaveAttribute('aria-label', 'September 2026: income •••, expenses •••, saved •••')
    expect(container.querySelector('.chart-key')).toHaveTextContent(/^September 2026income •••expenses •••$/)
    expect(chart.getAllByText('•••').length).toBeGreaterThan(0)
  })
})

describe('the primary "Split <amount> <month>"', () => {
  it('with unsplit amounts it opens the categories screen on that month', () => {
    renderWithSnapshot(<SplitAction />, snapshot)
    expect(screen.getByRole('link', { name: 'Split $1,144 of September' })).toHaveAttribute('href', '/cashflow/categories?month=2026-09')
  })

  it('none when all is split, for a viewer and with tracking off', () => {
    const { unmount } = renderWithSnapshot(<SplitAction />, allSplit(snapshot))
    expect(screen.queryByRole('link')).toBeNull()
    unmount()
    const off = renderWithSnapshot(<SplitAction />, { ...snapshot, trackFlows: false })
    expect(screen.queryByRole('link')).toBeNull()
    off.unmount()
    setAuth({ me: { name: 'Robin', rights: { edit: false, manage: false } } } as never)
    renderWithSnapshot(<SplitAction />, snapshot)
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('an unsplit amount without a rate: no button; the categories screen says it cannot be counted', () => {
    const unknown = { ...snapshot, spending: { ...snapshot.spending, months: snapshot.spending.months.map(m => (m.month === '2026-09' ? { ...m, unallocatedBase: null } : m)) } }
    renderWithSnapshot(<SplitAction />, unknown)
    expect(screen.queryByRole('link')).toBeNull()
    const { container } = renderWithSnapshot(<CategoriesLead />, unknown)
    expect(container.textContent).toBe('September 2026: a line has no exchange rate, so what is left to split cannot be counted.')
  })

  it('a month whose totals have no rate says so on the categories screen', () => {
    const month = snapshot.asOf.closedMonth
    const none = <T extends { month: string }>(months: T[]) => months.filter(m => m.month !== month)
    const { container } = renderWithSnapshot(<CategoriesLead />, { ...snapshot, cashflow: { ...snapshot.cashflow, closedMonth: null },
      spending: { ...snapshot.spending, months: none(snapshot.spending.months) }, income: { ...snapshot.income, months: none(snapshot.income.months) } })
    expect(container.textContent).toContain('a line has no exchange rate')
  })

  it('tracking off: the notice, then the period and what changed net worth', () => {
    renderWithSnapshot(<CashFlow />, { ...snapshot, trackFlows: false })
    expect(screen.getByText('Income and expenses tracking is off')).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Period' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What changed our net worth' })).toBeInTheDocument()
  })
})
