import { cleanup, fireEvent, screen, within } from '@testing-library/react'
import { CashFlow } from '../../../src/pages/CashFlow'
import { resetAuth, setAuth } from '../../../src/lib/authState'
import { spendingQuery } from '../../../src/modules/cashflow/spendingWrites'
import { demoFamilyData } from '../../helpers/demoFamily'
import { renderWithSnapshot, snapshotClient, stubSnapshotFetch } from '../../helpers/render'

const { snapshot, spending } = await demoFamilyData()

beforeEach(() => { stubSnapshotFetch(); window.history.replaceState({}, '', '/cashflow') })
afterEach(() => { resetAuth(); window.history.replaceState({}, '', '/'); vi.unstubAllGlobals() })

/** The page with /api/spending already read (the accounts that hold a category) */
function renderPage(search = '') {
  window.history.replaceState({}, '', `/cashflow${search}`)
  const client = snapshotClient(snapshot)
  client.setQueryData(spendingQuery.queryKey, spending)
  return renderWithSnapshot(<CashFlow />, snapshot, { client })
}
const expenses = () => within(screen.getByRole('region', { name: 'Expenses by category' }))
const rowTexts = () => [...expenses().getAllByRole('button', { expanded: false }), ...expenses().queryAllByRole('button', { expanded: true })]
const phone = (matches: boolean) => vi.stubGlobal('matchMedia', (query: string) => ({ matches: matches && query.includes('640'), addEventListener: () => {}, removeEventListener: () => {} }))

describe('expenses by category', () => {
  it('rows grouped loans / mandatory / by choice, largest first, with the difference from the usual', () => {
    renderPage()
    const groups = [...document.querySelectorAll('.cf-group')].map(g => g.textContent)
    expect(groups).toEqual(['Loans$3,065', 'Mandatory$4,190', 'By choice$2,110', 'Expenses without a category$1,144'])
    const names = [...document.querySelectorAll('button.cf-row .cf-row__name')].map(n => n.textContent)
    expect(names.slice(0, 7)).toEqual(['Loan payments', 'Groceries', 'Insurance', 'Housing', 'Health', 'Transport', 'Utilities'])
    const groceries = expenses().getByRole('button', { name: /^Groceries/ })
    expect(groceries).toHaveTextContent('$1,070+25')
    expect(expenses().getByRole('button', { name: /^Loan payments/ })).toHaveTextContent('as usual')
    expect(rowTexts().length).toBe(12)
  })

  it('the bars are of the largest category; with nothing to compare with there is no comparison column', () => {
    renderPage()
    const bar = (name: RegExp) => expenses().getByRole('button', { name }).querySelector<HTMLElement>('.cf-row__bar > i')!.style.width
    expect(bar(/^Loan payments/)).toBe('100%')
    expect(parseFloat(bar(/^Groceries/))).toBeCloseTo((1070 / 3065) * 100, 0)
    cleanup()
    renderPage('?m=2025-10')
    expect(document.querySelector('.cf-row__delta')).toBeNull()
    expect(expenses().getByRole('button', { name: /^Groceries/ })).toHaveTextContent(/^Groceries\$[\d,]+$/)
  })

  it('the quarter compares its average month', () => {
    renderPage('?p=quarter')
    expect(expenses().getByRole('button', { name: /^Travel/ })).toHaveTextContent('$4,600+1,103')
    expect(expenses().getByText('difference from a usual month, per month')).toBeInTheDocument()
  })

  it('a fully split year needs no coverage note; all time says how many months have categories and that there is no comparison', () => {
    renderPage('?p=year')
    expect(screen.queryByText(/months of the period here/)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'All time' }))
    expect(screen.getByText(/^Expense categories start in October 2025: 12 of 36 months of the period here, .* No comparison: there are no categories before the period\.$/)).toBeInTheDocument()
  })

  it('a viewer sees no split links', () => {
    setAuth({ me: { name: 'Robin', rights: { edit: false, manage: false } } } as never)
    renderPage()
    expect(screen.queryByRole('link', { name: /Split/ })).toBeNull()
  })
})

describe('a category opened', () => {
  it('Travel in the quarter: July 2026 the largest month, Bluefinch the source in September, a link to change its categories', () => {
    renderPage('?p=quarter')
    const travel = expenses().getByRole('button', { name: /^Travel/ })
    fireEvent.click(travel)
    expect(travel).toHaveAttribute('aria-expanded', 'true')
    expect(window.location.search).toBe('?p=quarter&category=11')
    const detail = document.querySelector<HTMLElement>('.cf-detail')!
    expect(detail).toHaveTextContent('Travel: $4,600 for July–September 2026 ($1,533 a month). Usually $430 (over the 6 months before). The largest month is July 2026, $3,820.')
    expect(within(detail).getByText('Where it came from in September')).toBeInTheDocument()
    expect(within(detail).getByText('Bluefinch High-Yield Savings')).toBeInTheDocument()
    // the loan payments come from other sources (the statement cards): they are listed too and add up to the category
    fireEvent.click(expenses().getByRole('button', { name: /^Loan payments/ }))
    const loans = document.querySelector<HTMLElement>('.cf-detail')!
    expect([...loans.querySelectorAll('.cf-sources li')].map(li => li.textContent)).toEqual([
      'Harborline card (Ryan), other source$2,570', 'Brisaluna card (Annika), other source$495',
    ])
    fireEvent.click(expenses().getByRole('button', { name: /^Travel/ }))
    expect(within(detail).getByRole('link', { name: 'Change the categories of September' })).toHaveAttribute('href', '/cashflow/categories?month=2026-09')
    expect([...detail.querySelectorAll('.cfband__net--now')]).toHaveLength(3)
  })

  it('a second click and Escape close it', () => {
    renderPage()
    const travel = expenses().getByRole('button', { name: /^Travel/ })
    fireEvent.click(travel)
    fireEvent.click(travel)
    expect(document.querySelector('.cf-detail')).toBeNull()
    fireEvent.click(travel)
    fireEvent.keyDown(document.querySelector('.cf-detail')!, { key: 'Escape' })
    expect(document.querySelector('.cf-detail')).toBeNull()
    expect(travel).toHaveFocus()
  })

  it('at 390 the browser\'s Back returns from the category to the page, not past it', async () => {
    phone(true)
    renderPage('?p=quarter')
    fireEvent.click(expenses().getByRole('button', { name: /^Travel/ }))
    expect(screen.getByRole('heading', { name: 'Travel' })).toBeInTheDocument()
    window.history.back()
    expect(await screen.findByRole('region', { name: 'Expenses by category' })).toBeInTheDocument()
    expect(window.location.search).toBe('?p=quarter')
  })

  it('at 390 it is a screen of its own with the way back', () => {
    phone(true)
    renderPage('?category=11')
    expect(screen.queryByRole('region', { name: 'Expenses by category' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Travel' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Income and expenses' }))
    expect(window.location.search).toBe('')
    expect(screen.getByRole('region', { name: 'Expenses by category' })).toBeInTheDocument()
  })
})

describe('by month and by family member', () => {
  it('who brought, spent and saved, the larger income first, adding up to the totals', () => {
    renderPage()
    const rows = [...screen.getByRole('region', { name: 'By family member' }).querySelectorAll('li')].map(r => r.textContent)
    expect(rows).toEqual(['RRyancame in $7,240, went out $6,100$1,140saved, 15.7%', 'AAnnikacame in $6,853, went out $4,409$2,443saved, 35.7%'])
  })

  it('the one-off line appears for December 2025', () => {
    renderPage('?m=2025-12')
    expect(screen.getByText('One-off income $7,000 (Bonus) is not counted in forecasts.')).toBeInTheDocument()
  })
})
