import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { MonthCloseState, SpendingRecords, StatementContext } from '../../src/domain/api'
import { DataView } from '../../src/pages/settings/DataView'
import { StatementsImport } from '../../src/pages/settings/StatementsImport'
import { authSettingsView } from '../helpers/authSettings'
import { jsonResponse } from '../helpers/http'
import { base } from '../helpers/monthClose'
import { renderAdmin } from '../helpers/render'

const categories: SpendingRecords['categories'] = [
  { id: 1, name: 'Groceries', kind: 'mandatory', flow: 'expense', oneOff: false }, { id: 2, name: 'Gifts', kind: 'optional', flow: 'expense', oneOff: false },
  { id: 3, name: 'Salary', kind: 'optional', flow: 'active', oneOff: false },
]
const CARD = [
  'Date,Description,Amount,Currency,Category',
  '2031-05-31,Start,-10.00,RUB,Groceries',
  '2031-06-01,Employer,1000.00,RUB,Salary',
  '2031-06-05,Corner Shop,-200.00,RUB,Supermarkets',
  '2031-06-09,Robin Q.,-300.00,RUB,Transfers',
  '2031-06-10,Bank,-50.00,RUB,Transfers',
  '2031-07-02,Corner Shop,-90.00,RUB,Groceries',
  '2031-07-31,Corner Shop,-1.00,RUB,Groceries',
].join('\n')
const fresh: MonthCloseState = { ...base, history: { endsAt: null, until: '2031-07', imported: null, accounts: [] } }
const context: StatementContext = { links: {}, balances: [], rates: { RUB: 1 }, loans: [{ month: '2031-06', name: 'Car', currency: 'RUB', amount: 50 }] }

function stub(state = fresh, over: Partial<StatementContext> = {}, problems: unknown[] = []) {
  const calls: { url: string; method: string; body: unknown }[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input), method = init?.method ?? 'GET'
    calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined })
    if (method !== 'GET') return jsonResponse({ problems, months: [], balances: 0 })
    return jsonResponse(url === '/api/month-close' ? state : url === '/api/month-close/statements' ? { ...context, ...over } : url === '/api/auth-settings' ? authSettingsView() : url === '/api/spending' ? { categories, accounts: [], sources: [] } : {})
  }))
  return calls
}
const choose = async (text: string, name = 'card.csv') => fireEvent.change(await screen.findByLabelText(/Choose statements|Add an account/), { target: { files: [new File([text], name, { type: 'text/csv' })] } })
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('Settings → Data → Load bank statements', () => {
  it('files, one question, the check, and the months are sent with the answer', async () => {
    const calls = stub()
    renderAdmin(<StatementsImport onClose={() => {}} />)
    await choose(CARD)
    expect(await screen.findByText(/7 operations/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    fireEvent.change(screen.getByRole('textbox', { name: 'Account name' }), { target: { value: 'Quillmark Card' } })
    fireEvent.change(screen.getByRole('textbox', { name: /Balance on July 31, 2031/ }), { target: { value: '400' } })
    // May has one last day in the file: it is not whole
    expect(screen.getByText('2 months will be loaded: June–July 2031.')).toBeInTheDocument()
    press('Next')

    // the supermarket is known, the loan payment is apart, the payee is asked about
    expect(screen.getByText('49% of expenses have a category')).toBeInTheDocument()
    expect(screen.getByText('Loan payments kept apart from expenses: 1.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'What were these payments for? Robin Q.' })).toBeInTheDocument()
    press('Gifts')
    expect(await screen.findByText('100% of expenses have a category')).toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Robin Q.' })).toHaveValue('2')
    press('Next')

    const row = screen.getByRole('row', { name: /June 2031/ })
    expect(within(row).getAllByRole('cell').map(c => c.textContent?.replace(/\s/g, ' '))).toEqual(['June 2031', '₽1,000', '₽500', '₽491'])
    expect(screen.getByText(/before the first operation on May 31, 2031: ₽51/)).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Load 2 months' })).toBeEnabled())
    press('Load 2 months')
    expect(await screen.findByRole('heading', { name: '2 months loaded' })).toBeInTheDocument()
    expect(calls.find(c => c.method === 'POST' && c.url === '/api/month-close/history')?.body).toEqual({
      accounts: [{ name: 'Quillmark Card', member: 'Robin', class: 'bank', currency: 'RUB' }],
      months: [{ month: '2031-06', values: [491] }, { month: '2031-07', values: [400] }],
      flows: [
        { account: 0, month: '2031-06', active: 1000, passive: 0, expense: 500, items: [{ categoryId: 3, amount: 1000 }, { categoryId: 1, amount: 200 }, { categoryId: 2, amount: 300 }] },
        { account: 0, month: '2031-07', active: 0, passive: 0, expense: 91, items: [{ categoryId: 1, amount: 91 }] },
      ],
      loans: [{ month: '2031-06', name: 'Car', amount: 50 }],
      links: { 'RUB|out|p|robin q.': 2 },
    })
  })

  it('a balance that would have been below zero stops the loading; a skipped question is not asked again', async () => {
    stub()
    renderAdmin(<StatementsImport onClose={() => {}} />)
    await choose(CARD)
    fireEvent.change(await screen.findByRole('textbox', { name: 'Account name' }), { target: { value: 'Card' } })
    fireEvent.change(screen.getByRole('textbox', { name: /Balance on/ }), { target: { value: '5' } })
    press('Next')
    press('I don’t know, skip')
    expect(screen.getByText('No more questions')).toBeInTheDocument()
    press('Next')
    expect(screen.getByText('The balance does not add up')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Load 2 months' })).toBeDisabled())
  })

  it('counts from the closed month of a recorded account, and asks for statements that reach it', async () => {
    const recorded = { ...base, history: { ...base.history, endsAt: '2031-06' } }
    stub(recorded, { balances: [{ name: 'Quillmark Bank', member: 'Robin', month: '2031-07', value: 400 }] })
    renderAdmin(<StatementsImport onClose={() => {}} />)
    await choose(CARD)
    fireEvent.change(await screen.findByRole('combobox', { name: 'Account' }), { target: { value: '0' } })
    expect(screen.getByText(/Counted from the balance of July 2031/)).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: /Balance on/ })).toBeNull()
    expect(screen.getByText('One month will be loaded: June 2031.')).toBeInTheDocument()
  })

  it('stops at rows it cannot read, foreign amounts, a second file of the account, and a file without operations', async () => {
    stub()
    renderAdmin(<StatementsImport onClose={() => {}} />)
    await choose(`${CARD}\n2031-07-31,Hotel,-5.00,EUR,Travel\n2031-07-31,Broken,12x,RUB,Travel`)
    expect(await screen.findByText(/1 row could not be read/)).toBeInTheDocument()
    expect(screen.getByText(/1 operation is not in RUB/)).toBeInTheDocument()
    await choose('nothing here', 'notes.txt')
    expect(await screen.findByText(/No operations found in this file/)).toBeInTheDocument()
    press('Remove notes.txt')
    press('Remove card.csv')
    await choose(CARD, 'a.csv')
    await choose(CARD, 'b.csv')
    await waitFor(() => expect(screen.getAllByRole('textbox', { name: 'Account name' })).toHaveLength(2))
    for (const name of screen.getAllByRole('textbox', { name: 'Account name' })) fireEvent.change(name, { target: { value: 'Card' } })
    expect(screen.getByText(/This account already has a file/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
  })

  it('a file with nothing but income is read like the other file of the bank', async () => {
    stub()
    renderAdmin(<StatementsImport onClose={() => {}} />)
    await choose(CARD, 'card.csv')
    await choose('Date,Description,Amount,Currency,Category\n2031-06-09,Incoming,300.00,RUB,Transfers', 'savings.csv')
    expect(await screen.findByText(/^1 operation,/)).toBeInTheDocument()
  })

  it('says what the server would refuse', async () => {
    stub(fresh, {}, [{ code: 'unknown_currency', params: { name: 'Card', currency: 'XXX' } }])
    renderAdmin(<StatementsImport onClose={() => {}} />)
    await choose(CARD)
    fireEvent.change(await screen.findByRole('textbox', { name: 'Account name' }), { target: { value: 'Card' } })
    fireEvent.change(screen.getByRole('textbox', { name: /Balance on/ }), { target: { value: '400' } })
    press('Next')
    press('Enough, go on')
    expect(await screen.findByRole('alert')).toHaveTextContent('the currency XXX is not in the project')
    expect(screen.getByRole('button', { name: 'Load 2 months' })).toBeDisabled()
  })

  it('answers can be changed, a step taken back, the account described, and the loaded months deleted', async () => {
    const state = { ...fresh, members: ['Robin', 'Noa'], history: { ...fresh.history, imported: { first: '2031-06', last: '2031-07', accounts: [] } } }
    const calls = stub(state)
    const onClose = vi.fn()
    renderAdmin(<StatementsImport onClose={onClose} />)
    await choose(`${CARD}\n2031-06-20,Teller,400.00,RUB,Cash deposit\n2031-06-21,Uncle,200.00,RUB,Transfers`)
    fireEvent.change(await screen.findByRole('textbox', { name: 'Account name' }), { target: { value: 'Card' } })
    fireEvent.change(screen.getByRole('textbox', { name: /Balance on/ }), { target: { value: '1000' } })
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    fireEvent.change(screen.getByRole('combobox', { name: 'Owner' }), { target: { value: 'Noa' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Type' }), { target: { value: 'other' } })
    press('Next')
    // cash first, then the payee, then the relative's transfer
    press('No, it is our own money')
    fireEvent.change(screen.getByRole('combobox', { name: 'Another category' }), { target: { value: 'loan:Car' } })
    expect(screen.getByRole('heading', { name: 'What income is this? Uncle' })).toBeInTheDocument()
    press('Salary')
    fireEvent.change(screen.getByRole('combobox', { name: 'Robin Q.' }), { target: { value: '1' } })
    fireEvent.change(screen.getByRole('combobox', { name: 'Cash deposit' }), { target: { value: '3' } })
    press('Back')
    expect(screen.getByRole('textbox', { name: 'Account name' })).toHaveValue('Card')
    press('Next')
    press('Next')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Back' })).toBeEnabled())
    press('Back')
    press('Next')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Load 2 months' })).toBeEnabled())
    press('Load 2 months')
    await screen.findByRole('heading', { name: '2 months loaded' })
    const sent = calls.find(c => c.method === 'POST' && c.url === '/api/month-close/history')!.body as { accounts: unknown; flows: { active: number; items: unknown }[] }
    expect(sent.accounts).toEqual([{ name: 'Card', member: 'Noa', class: 'other', currency: 'RUB' }])
    expect(sent.flows[0]).toMatchObject({ active: 1600, items: [{ categoryId: 3, amount: 1600 }, { categoryId: 1, amount: 500 }] })
    press('Delete imported history')
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete imported history' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(calls.some(c => c.method === 'DELETE' && c.url === '/api/month-close/history')).toBe(true)
  })

  it('a file’s columns can be corrected; leaving with files asks first', async () => {
    stub()
    const onClose = vi.fn()
    renderAdmin(<StatementsImport onClose={onClose} />)
    await choose('Date;Description;Amount\n01.06.2031;Shop;1,234')
    fireEvent.change(await screen.findByRole('combobox', { name: 'Which amounts are expenses' }), { target: { value: 'income' } })
    fireEvent.change(screen.getByRole('combobox', { name: /Which mark separates/ }), { target: { value: '.' } })
    expect(await screen.findByText(/^1 operation,/)).toBeInTheDocument()
    press('Cancel')
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Discard changes' }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('opens from the Data page, and is absent while income and expenses are not tracked', async () => {
    stub()
    const { unmount } = renderAdmin(<DataView />)
    fireEvent.click(await screen.findByRole('button', { name: 'Load bank statements' }))
    expect(await screen.findByText(/Choose a CSV statement for each account/)).toBeInTheDocument()
    unmount()
    stub({ ...fresh, flows: false })
    renderAdmin(<DataView />)
    expect(await screen.findByRole('heading', { name: 'Import history' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Load bank statements' })).toBeNull()
  })
})
