import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import type { DraftRequest, MonthCloseState, SpendingRecords } from '../../../src/domain/api'
import type { SpendingCategory } from '../../../src/domain/types'
import { deferred, jsonResponse } from '../../helpers/http'
import { account, base, noSpending, renderScreen } from '../../helpers/monthClose'

// Loading a bank statement (CSV) into an account's income and expenses of the month being closed.

const food: SpendingCategory = { id: 2, name: 'Food', kind: 'mandatory', flow: 'expense', oneOff: false }
const fun: SpendingCategory = { id: 3, name: 'Fun', kind: 'optional', flow: 'expense', oneOff: false }
const interest: SpendingCategory = { id: 4, name: 'Interest', kind: 'optional', flow: 'passive', oneOff: false }
const spending: SpendingRecords = { ...noSpending, categories: [food, fun, interest] }
const CSV = [
  'Date;Description;Category;Amount;Currency',
  '03.06.2031;Corner Grocer;Food;-1200.50;RUB', '05.06.2031;Cinema;Leisure;-300.00;RUB', '06.06.2031;Card to card;Leisure;-700.00;RUB',
  '10.06.2031;Quillmark Ltd;Pay;5000.00;RUB', '30.06.2031;Deposit;Bank;12.30;RUB', '15.06.2031;Mortgage;Bank;-900.00;RUB', '01.07.2031;Later;Food;-5.00;RUB',
].join('\n')

function stub(state: MonthCloseState) {
  const writes: { url: string; body: unknown }[] = []
  let current = state
  let records = spending
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (!init?.method || init.method === 'GET') return jsonResponse(url === '/api/spending' ? records : current)
    const body = JSON.parse(String(init.body))
    writes.push({ url, body })
    if (url.startsWith('/api/spending/months/')) {
      records = { ...records, accounts: [{ month: '2031-06', bank: body.bank, member: body.member, currency: 'RUB', totals: null, items: body.items, allocated: { active: 0, passive: 0, expense: 0 }, orphaned: false }] }
      return jsonResponse(records)
    }
    current = { ...current, rows: (body as DraftRequest).rows }
    return jsonResponse(current)
  }))
  return writes
}

async function openDialog() {
  fireEvent.click(await screen.findByRole('button', { name: 'Enter amounts: Quillmark Bank' }))
  fireEvent.click((await screen.findAllByRole('button', { name: 'Load a bank statement' }))[0])
  return screen.findByRole('dialog', { name: 'Bank statement: Quillmark Bank' })
}
const choose = (dialog: HTMLElement, text: string) => {
  const file = new File([text], 'june.csv', { type: 'text/csv' })
  // jsdom's File has no arrayBuffer()
  Object.assign(file, { arrayBuffer: async () => new TextEncoder().encode(text).buffer })
  fireEvent.change(dialog.querySelector('input[type="file"]')!, { target: { files: [file] } })
}
const plain = (el: HTMLElement) => (el.textContent ?? '').replace(/\s/g, ' ')

it('fills in the totals and the lines by category only after the button, and leaves out what the person says', async () => {
  const writes = stub({ ...base, rows: [account('Quillmark Bank'), account('Deposit')], loanPayments: [{ name: 'Home', currency: 'RUB', scheduled: 900, amount: null }] })
  renderScreen()
  const dialog = await openDialog()
  expect(within(dialog).getByRole('button', { name: 'Fill in the amounts' })).toBeDisabled()
  choose(dialog, CSV)

  const status = await within(dialog).findByText(/^Income: /)
  expect(plain(status)).toMatch(/Income: .*5,012\.30.*expenses: .*2,200\.50/)
  expect(plain(dialog)).toContain('1 operation of other months is left out.')
  expect(plain(dialog)).toContain('1 operation equals a loan payment of this month and is not counted')

  // a category of the bank's goes to one of the family's; one transfer in it is left out
  const group = (name: string) => within(dialog).getByRole('heading', { name }).closest('details')!
  group('Leisure').open = true
  fireEvent(group('Leisure'), new Event('toggle'))
  fireEvent.change(await within(group('Leisure')).findByRole('combobox', { name: 'Category in Monido' }), { target: { value: '3' } })
  fireEvent.change(within(group('Leisure')).getByRole('combobox', { name: 'Card to card, 06.06.2031' }), { target: { value: 'skip' } })
  const bank = [...dialog.querySelectorAll('details')].find(d => d.querySelector('h3')?.textContent === 'Bank' && d.textContent?.includes('+'))!
  bank.open = true
  fireEvent(bank, new Event('toggle'))
  fireEvent.change(await within(bank).findByRole('combobox', { name: 'Category in Monido' }), { target: { value: '4' } })
  expect(plain(status)).toMatch(/expenses: .*1,500\.50/)
  expect(writes).toEqual([])

  fireEvent.click(within(dialog).getByRole('button', { name: 'Fill in the amounts' }))
  await waitFor(() => expect(writes.map(w => w.url)).toEqual(['/api/month-close/2031-06/draft', '/api/spending/months/2031-06/account']))
  expect((writes[0].body as DraftRequest).rows[0]).toMatchObject({ balance: null, active: 5000, passive: 12.3, expense: 1500.5 })
  expect(writes[1].body).toMatchObject({ bank: 'Quillmark Bank', items: expect.arrayContaining([{ categoryId: 2, amount: 1200.5 }, { categoryId: 3, amount: 300 }, { categoryId: 4, amount: 12.3 }]) })
})

it('asks what unsigned amounts are, and says when a file holds no operations', async () => {
  stub(base)
  renderScreen()
  const dialog = await openDialog()
  choose(dialog, 'nothing here')
  expect(await within(dialog).findByText(/No operations found in this file/)).toBeInTheDocument()
  choose(dialog, 'Date;Description;Amount\n03.06.2031;Shop;20.50')
  const sign = await within(dialog).findByRole('combobox', { name: 'Which amounts are expenses' })
  expect(within(dialog).getByRole('button', { name: 'Fill in the amounts' })).toBeDisabled()
  fireEvent.change(sign, { target: { value: 'income' } })
  expect(plain(await within(dialog).findByText(/^Income: /))).toMatch(/expenses: .*20\.50/)
})

it('drops the file before as soon as another is chosen, and an older read that ends later', async () => {
  stub(base)
  renderScreen()
  const dialog = await openDialog()
  const slow = deferred<ArrayBuffer>()
  const file = new File([''], 'slow.csv')
  Object.assign(file, { arrayBuffer: () => slow.promise })
  choose(dialog, CSV)
  await within(dialog).findByText(/^Income: /)
  fireEvent.change(dialog.querySelector('input[type="file"]')!, { target: { files: [file] } })
  expect(within(dialog).getByRole('button', { name: 'Fill in the amounts' })).toBeDisabled()
  choose(dialog, CSV)
  await within(dialog).findByText(/^Income: /)
  await act(async () => { slow.resolve(new TextEncoder().encode('nothing here').buffer) })
  expect(within(dialog).getByText('june.csv')).toBeInTheDocument()
})
