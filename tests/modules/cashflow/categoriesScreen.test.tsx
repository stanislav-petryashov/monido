import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { FlowsScreen } from '../../../src/modules/cashflow/FlowsScreen'
import { CategoriesLead } from '../../../src/modules/cashflow/CategoriesLead'
import { resetAuth, setAuth } from '../../../src/lib/authState'
import { snapshotQueryKey } from '../../../src/lib/useFinanceData'
import { demoFamilyData, DEMO_TODAY } from '../../helpers/demoFamily'
import { jsonResponse } from '../../helpers/http'
import { spendingQuery } from '../../../src/modules/cashflow/spendingWrites'
import { renderAdmin, testClient } from '../../helpers/render'

// the demo family on 12.11.2026: September is the last closed month, October is open; September's accounts leave
// 1 144,15 $ of expenses and 280 $ of income without a category
const { snapshot, spending } = await demoFamilyData()
const HARBORLINE = 'Split: Harborline Checking (Ryan), September 2026'
const HARBORLINE_FORM = 'Split by category: Harborline Checking (Ryan), September 2026'

interface Call { url: string; method: string; body?: unknown }

/** The screen's reads answered from the demo; a write records its call and answers `onWrite` (the same state by default) */
function stub(onWrite: (call: Call) => Response | null = () => null, read: () => typeof spending = () => spending, data = snapshot) {
  const calls: Call[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    const method = init?.method ?? 'GET'
    if (url === '/api/admin/currencies') return jsonResponse({ rows: [{ rowid: 1, code: 'EUR' }, { rowid: 2, code: 'USD' }], columns: ['code'] })
    if (url === '/api/settings') return jsonResponse({ language: 'en-US', currency: 'USD' })
    if (url === '/api/month-close') return jsonResponse({ month: '2026-10', queue: ['2026-10'], incomplete: [], lastClosed: { month: '2026-09', reopenable: true } })
    if (url === '/api/spending' && method === 'GET') return jsonResponse(read())
    if (url === '/api/snapshot') return jsonResponse(data)
    if (url.startsWith('/api/spending')) {
      const call = { url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined }
      calls.push(call)
      return onWrite(call) ?? jsonResponse(spending)
    }
    return jsonResponse({})
  }))
  return calls
}

function render(data = snapshot) {
  const client = testClient()
  client.setQueryData(snapshotQueryKey(null), data)
  return { ...renderAdmin(<FlowsScreen />, { client }), client }
}
const table = () => screen.findByRole('list', { name: /^Categories by month: / })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(DEMO_TODAY)
  window.history.replaceState({}, '', '/cashflow/categories')
})
afterEach(() => { vi.useRealTimers(); resetAuth(); window.history.replaceState({}, '', '/') })

describe('the categories screen on the demo family', () => {
  it('opens on September 2026, the last closed month with something to split, not on the open October', async () => {
    stub()
    render()
    expect(await table()).toHaveAccessibleName('Categories by month: September 2026')
    expect(screen.getByRole('button', { name: /^September 2026:/ })).toHaveAttribute('aria-pressed', 'true')
    // the open month is split in Close month
    expect(screen.queryByRole('button', { name: /^October 2026:/ })).toBeNull()
    // whole percent in the row, the exact share in the button's name
    expect(screen.getByRole('button', { name: 'September 2026: 89.1% of expenses' })).toHaveTextContent('Sep89%')
    expect(screen.getByRole('button', { name: 'March 2026: 83.9% of expenses' })).toHaveTextContent('Mar84%')
    expect(screen.queryByRole('button', { name: /^December 2026:/ })).toBeNull()
  })

  it('the summary beside the rows: the share split and what is left, as the lead says it', async () => {
    stub()
    render()
    await table()
    const card = screen.getByRole('region', { name: 'Categories by month' })
    expect(card).toHaveTextContent('89%of September expenses split')
    expect(card).toHaveTextContent('Expenses left$1,144')
    expect(card).toHaveTextContent('Income left$280')
  })

  it('what is left to split is counted in the card alone: no line under the title', async () => {
    stub()
    const client = testClient()
    client.setQueryData(snapshotQueryKey(null), snapshot)
    renderAdmin(<><p data-testid="lead"><CategoriesLead /></p><FlowsScreen /></>, { client })
    await table()
    expect(screen.getByTestId('lead')).toBeEmptyDOMElement()
    fireEvent.click(screen.getByRole('button', { name: /^July 2026:/ }))
    expect(screen.getByTestId('lead')).toBeEmptyDOMElement()
    expect(window.location.search).toBe('?month=2026-07')
  })

  it('an open month asked for by the address says it is not closed, and the lead names no month', async () => {
    window.history.replaceState({}, '', '/cashflow/categories?month=2026-10')
    stub()
    const client = testClient()
    client.setQueryData(snapshotQueryKey(null), snapshot)
    renderAdmin(<><p data-testid="lead"><CategoriesLead /></p><FlowsScreen /></>, { client })
    expect(await screen.findByRole('button', { name: 'October 2026: Not closed' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('lead')).toHaveTextContent('Split your income and expenses by category.')
  })

  it('an account split in full offers Edit, one with something left Split; the years only when there are two', async () => {
    const own = (a: (typeof spending.accounts)[number]) => a.month === '2026-09' && a.bank === 'Harborline Checking'
    const full = { ...spending, accounts: spending.accounts.filter(a => a.month >= '2026-01')
      .map(a => (own(a) ? { ...a, allocated: { active: a.totals!.active ?? 0, passive: a.totals!.passive ?? 0, expense: a.totals!.expense ?? 0 } } : a)),
    sources: spending.sources.filter(s => s.month >= '2026-01') }
    stub(undefined, () => full)
    render()
    await table()
    expect(screen.getByRole('button', { name: 'Edit: Harborline Checking (Ryan), September 2026' })).toHaveClass('btn--quiet')
    expect(screen.queryByRole('button', { name: HARBORLINE })).toBeNull()
    expect(screen.queryByRole('group', { name: 'Year' })).toBeNull()
  })

  it('a month with income categories and no expense lines says income only', async () => {
    const noMarch = { ...snapshot, spending: { ...snapshot.spending, months: snapshot.spending.months.filter(m => m.month !== '2026-03') } }
    stub(undefined, undefined, noMarch)
    render(noMarch)
    await table()
    expect(screen.getByRole('button', { name: 'March 2026: income only' })).toBeInTheDocument()
  })

  it('opens on ?month= when given', async () => {
    window.history.replaceState({}, '', '/cashflow/categories?month=2026-07')
    stub()
    render()
    expect(await table()).toHaveAccessibleName('Categories by month: July 2026')
  })

  it('accounts with what each leaves; no idle account on the demo; loan payments split by themselves, the cards they were paid from under them', async () => {
    stub()
    render()
    const rows = within(await table()).getAllByRole('listitem')
    expect(rows.map(r => `${r.querySelector('strong')!.textContent}: ${[...r.querySelectorAll('.note')].map(x => x.textContent).join('; ')}`)).toEqual([
      'Bluefinch High-Yield Savings: not split: expenses $510',
      'Harborline Checking: not split: income $280, expenses $300',
      'Kestrel Brokerage: all split',
      'Rheinau Bank: not split: expenses €290',
      'Loan payments: split by themselves',
      'Brisaluna card (Annika): ',
      'Harborline card (Ryan): ',
    ])
    expect(rows.find(r => r.textContent.includes('Loan payments'))).toHaveTextContent('$3,065')
    // every demo account moves every month (the line itself is covered by FlowsScreen.test.tsx)
    expect(screen.queryByText(/^No movement/)).toBeNull()
  })

  it('the editor opens in place; the remainder follows the typing; Save sends the lines with their base', async () => {
    const calls = stub()
    render()
    fireEvent.click(await screen.findByRole('button', { name: HARBORLINE }))
    const editor = await screen.findByRole('form', { name: HARBORLINE_FORM })
    const expenses = within(editor).getByRole('group', { name: 'Expenses' })
    expect(expenses).toHaveTextContent('Of 3,530: 3,230 split, 300 not split')
    fireEvent.click(within(editor).getByRole('button', { name: 'Add expense line' }))
    const lines = within(expenses).getAllByRole('group', { name: /^Expense line/ })
    const last = lines[lines.length - 1]!
    fireEvent.change(within(last).getByRole('combobox'), { target: { value: String(spending.categories.find(c => c.name === 'Other')!.id) } })
    fireEvent.change(within(last).getByLabelText(/^Amount/), { target: { value: '300' } })
    expect(expenses).toHaveTextContent('that is everything')
    fireEvent.submit(editor)
    await waitFor(() => expect(calls).toHaveLength(1))
    const sent = calls[0]!.body as { bank: string; items: { categoryId: number; amount: number }[]; base: unknown }
    expect(calls[0]!.url).toBe('/api/spending/months/2026-09/account')
    expect(sent.bank).toBe('Harborline Checking')
    expect(sent.items.reduce((n, i) => n + (spending.categories.find(c => c.id === i.categoryId)!.flow === 'expense' ? i.amount : 0), 0)).toBe(3530)
    expect(sent.base).toEqual(spending.accounts.find(a => a.month === '2026-09' && a.bank === 'Harborline Checking')!.items)
  })

  it('Save with an empty line and nothing else does not say "saved": the line is marked', async () => {
    const calls = stub()
    render()
    fireEvent.click(await screen.findByRole('button', { name: HARBORLINE }))
    const editor = await screen.findByRole('form', { name: HARBORLINE_FORM })
    fireEvent.click(within(editor).getByRole('button', { name: 'Add expense line' }))
    fireEvent.submit(editor)
    expect(await within(editor).findByText('Enter the amount or remove the line')).toBeInTheDocument()
    expect(calls).toHaveLength(0)
    const amounts = within(editor).getAllByLabelText(/^Amount: Expense line/)
    fireEvent.change(amounts.at(-1)!, { target: { value: '300' } })
    expect(within(editor).queryByText('Enter the amount or remove the line')).toBeNull()
    fireEvent.submit(editor)
    await waitFor(() => expect(calls).toHaveLength(1))
  })

  it('a 409 row_changed keeps the editor with what was typed and says so', async () => {
    stub(() => jsonResponse({ error: { code: 'row_changed' } }, 409))
    render()
    fireEvent.click(await screen.findByRole('button', { name: HARBORLINE }))
    const editor = await screen.findByRole('form', { name: HARBORLINE_FORM })
    fireEvent.change(within(editor).getByLabelText('Amount: Expense line 1'), { target: { value: '800' } })
    fireEvent.submit(editor)
    expect(await screen.findByText(/Row changed after this edit/)).toBeInTheDocument()
    expect(screen.getByRole('form', { name: HARBORLINE_FORM })).toBeInTheDocument()
    expect(within(editor).getByLabelText('Amount: Expense line 1')).toHaveValue('800')
  })

  it('the base is the lines as the editor opened: another device’s lines read meanwhile do not move it, the save is refused', async () => {
    const opened = spending.accounts.find(a => a.month === '2026-09' && a.bank === 'Harborline Checking')!.items
    // another device saved Harborline's lines after the editor opened; the screen reads them on its next refetch
    const theirs = { ...spending, accounts: spending.accounts.map(a => (a.month === '2026-09' && a.bank === 'Harborline Checking' ? { ...a, items: a.items.slice(1) } : a)) }
    let current = spending
    const calls = stub(call => (JSON.stringify((call.body as { base: unknown }).base) === JSON.stringify(current.accounts.find(a => a.month === '2026-09' && a.bank === 'Harborline Checking')!.items)
      ? null : jsonResponse({ error: { code: 'row_changed' } }, 409)), () => current)
    const { container, client } = render()
    fireEvent.click(await screen.findByRole('button', { name: HARBORLINE }))
    const editor = await screen.findByRole('form', { name: HARBORLINE_FORM })
    current = theirs
    await client.refetchQueries({ queryKey: spendingQuery.queryKey })
    expect(client.getQueryData<typeof spending>(spendingQuery.queryKey)!.accounts.find(a => a.month === '2026-09' && a.bank === 'Harborline Checking')!.items).toHaveLength(opened.length - 1)
    fireEvent.change(within(editor).getByLabelText('Amount: Expense line 1'), { target: { value: '800' } })
    fireEvent.submit(editor)
    await waitFor(() => expect(calls).toHaveLength(1))
    expect((calls[0]!.body as { base: unknown }).base).toEqual(opened)
    expect(await screen.findByText(/Row changed after this edit/)).toBeInTheDocument()
    expect(within(container).getByRole('form', { name: HARBORLINE_FORM })).toBeInTheDocument()
  })

  it('Escape asks before discarding what was typed', async () => {
    const calls = stub()
    render()
    fireEvent.click(await screen.findByRole('button', { name: HARBORLINE }))
    const editor = await screen.findByRole('form', { name: HARBORLINE_FORM })
    fireEvent.change(within(editor).getByLabelText('Amount: Expense line 1'), { target: { value: '800' } })
    fireEvent.keyDown(within(editor).getByLabelText('Amount: Expense line 1'), { key: 'Escape' })
    fireEvent.click(await screen.findByRole('button', { name: 'Discard changes' }))
    await waitFor(() => expect(screen.queryByRole('form', { name: HARBORLINE_FORM })).toBeNull())
    expect(calls).toEqual([])
  })

  it('a viewer sees the split, no "Break down" and no editor', async () => {
    stub()
    setAuth({ me: { name: 'Ryan', rights: { edit: false, manage: false } } } as never)
    render()
    expect(within(await table()).getByText('Harborline Checking')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Split:/ })).toBeNull()
    expect(screen.queryByRole('form')).toBeNull()
  })
})
