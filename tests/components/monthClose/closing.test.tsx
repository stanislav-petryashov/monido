import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { typeText } from '../../helpers/adminScreens'
import { DataPage } from '../../../src/pages/admin/DataPage'
import { MonthCloseView } from '../../../src/pages/admin/MonthCloseView'
import { fmtCurrency, fmtMonth } from '../../../src/lib/formatters'
import { useMonthClose } from '../../../src/pages/admin/useMonthClose'
import { deferred, jsonResponse } from '../../helpers/http'
import { ru, withLanguage } from '../../helpers/i18n'
import { resetAuth } from '../../../src/lib/authState'
import { renderAdmin, snapshotClient, stubPrivacyOn, testClient } from '../../helpers/render'
import { makeSnapshot } from '../../helpers/snapshot'
import { snapshotQueryKey } from '../../../src/lib/useFinanceData'
import type { FinanceSnapshot } from '../../../src/domain/types'
import type { MonthCloseState } from '../../../src/domain/api'
import { account, base, renderScreen, stubState, closable } from '../../helpers/monthClose'

afterEach(() => { act(() => { resetAuth() }) })

/** The snapshot in the cache stays: the stubbed server answers every read with the month's state */
function freshClient(snapshot: FinanceSnapshot) {
  const client = snapshotClient(snapshot)
  client.setQueryDefaults(snapshotQueryKey(null), { staleTime: Infinity })
  return client
}

describe('Month-close wizard', () => {
  it('lets “Close” be pressed while a save started by leaving a field is still running', async () => {
    const ready = { ...base, problems: [], rows: base.rows.map(r => ({ ...r, balance: 1, active: 0, passive: 0, expense: 0 })) }
    stubState(ready, () => new Promise(() => {}) as never)
    renderScreen()
    const field = await screen.findByLabelText('Expense: Quillmark Bank')
    fireEvent.change(field, { target: { value: '7' } })
    fireEvent.blur(field)
    expect(closable(screen.getByRole('button', { name: 'Close June 2031' }))).toBe(true)
  })

  it('offers to bring back accounts that earlier months had and this one lacks', async () => {
    stubState({ ...base, suggested: [{ name: 'Broker', member: 'Shared', currency: 'RUB', class: 'broker' }] }, () => base)
    renderScreen()
    fireEvent.click(await screen.findByRole('button', { name: 'Add account: Broker (Joint)' }))
    expect(screen.getByLabelText('Balance: Broker')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add account: Broker (Joint)' })).toBeNull()
  })

  it('warns that rows already stored for this month will be replaced on closing', async () => {
    stubState({ ...base, strayRows: 2 })
    renderScreen()
    expect(await screen.findByText(/This month already has 2 entries made elsewhere/)).toBeInTheDocument()
  })

  it('puts “Fix” beside the month’s title, above the accounts, and names the waiting months', async () => {
    stubState({ ...base, lastClosed: { month: '2031-05', reopenable: true } })
    renderScreen()
    const undo = await screen.findByRole('button', { name: 'Fix May' })
    expect(undo.parentElement).toHaveClass('page-action-slot')
    expect(undo.compareDocumentPosition(screen.getAllByRole('table')[0]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('Next: July 2031')).toBeInTheDocument()
  })

  it('marks an account as closing from its menu and can undo it', async () => {
    stubState(base, () => base)
    renderScreen()
    fireEvent.click(await screen.findByRole('button', { name: 'Actions: Deposit' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Account closed this month' }))
    expect(screen.getByText('closes this month')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Actions: Deposit' }))
    expect(screen.getByRole('menuitem', { name: 'Keep the account' })).toBeInTheDocument()
  })

  it('adds an account in the form and refuses a duplicate', async () => {
    stubState({ ...base, members: ['Robin'], currencies: ['RUB'] }, () => base)
    renderScreen()
    fireEvent.click(await screen.findByRole('button', { name: 'Add account' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Name' }), { target: { value: 'Quillmark Bank' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByText('This account is already in the month')).toBeInTheDocument()
    fireEvent.change(screen.getByRole('combobox', { name: 'Name' }), { target: { value: 'Savings' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    expect(screen.getByLabelText('Balance: Savings')).toBeInTheDocument()
  })

  it('closes a complete month, says so and moves to the next one', async () => {
    const ready = { ...base, problems: [], rows: base.rows.map(r => ({ ...r, balance: 1, active: 0, passive: 0, expense: 0 })) }
    const next = { ...base, queue: ['2031-07'], month: '2031-07', lastClosed: { month: '2031-06', reopenable: true } }
    const calls: string[] = []
    stubState(ready, url => { calls.push(url); return url.endsWith('/close') ? next : ready })
    renderScreen()
    fireEvent.click(await screen.findByRole('button', { name: 'Close June 2031' }))
    await screen.findByRole('heading', { name: 'June 2031 closed' })
    expect(calls).toEqual(['/api/month-close/2031-06/draft', '/api/month-close/2031-06/close'])
    expect(await screen.findByRole('button', { name: 'Close July 2031' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fix June' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'View results' })).toHaveAttribute('href', '/?month=2031-06')
    // the card says it: no message on top of it, and the card's title takes the focus
    expect(screen.getAllByText('June 2031 closed')).toHaveLength(1)
    await waitFor(() => expect(screen.getByRole('heading', { name: 'June 2031 closed' })).toHaveFocus())
  })

  it('?fix=1, the link of the unexplained row on Overview, asks at once to open the last closed month', async () => {
    window.history.replaceState({}, '', '/close?fix=1')
    stubState({ ...base, lastClosed: { month: '2031-05', reopenable: true } }, () => base)
    renderScreen()
    const dialog = await screen.findByRole('dialog', { name: 'Fix May 2031?' })
    expect(window.location.search).toBe('')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('a double click on “Close” closes the month once: one save, one close, no failure notice', async () => {
    const ready = { ...base, problems: [], rows: base.rows.map(r => ({ ...r, balance: 1, active: 0, passive: 0, expense: 0 })) }
    const next = { ...base, queue: ['2031-07'], month: '2031-07', lastClosed: { month: '2031-06', reopenable: true } }
    const calls: string[] = []
    stubState(ready, url => { calls.push(url); return url.endsWith('/close') ? next : ready })
    renderScreen()
    const close = await screen.findByRole('button', { name: 'Close June 2031' })
    fireEvent.click(close)
    fireEvent.click(close)
    await screen.findByRole('heading', { name: 'June 2031 closed' })
    expect(calls).toEqual(['/api/month-close/2031-06/draft', '/api/month-close/2031-06/close'])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('“Close” is off while the close is under way', async () => {
    const ready = { ...base, problems: [], rows: base.rows.map(r => ({ ...r, balance: 1, active: 0, passive: 0, expense: 0 })) }
    // the draft save never answers: the close stays under way
    vi.stubGlobal('fetch', vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
      !init?.method || init.method === 'GET' ? Promise.resolve(jsonResponse(ready)) : new Promise<Response>(() => {})))
    renderScreen()
    const close = await screen.findByRole('button', { name: 'Close June 2031' })
    fireEvent.click(close)
    await waitFor(() => expect(close).toBeDisabled())
  })

  it('closing a month marks the snapshot stale at once: the menu badge counts the months left', async () => {
    const ready = { ...base, problems: [], rows: base.rows.map(r => ({ ...r, balance: 1, active: 0, passive: 0, expense: 0 })) }
    const next = { ...base, queue: ['2031-07'], month: '2031-07', lastClosed: { month: '2031-06', reopenable: true } }
    stubState(ready, url => (url.endsWith('/close') ? next : ready))
    const client = testClient()
    client.setQueryData(['snapshot'], { cached: true })
    renderAdmin(<DataPage screen={MonthCloseView} />, { client })
    fireEvent.click(await screen.findByRole('button', { name: 'Close June 2031' }))
    await screen.findByRole('button', { name: 'Close July 2031' })
    expect(client.getQueryState(['snapshot'])?.isInvalidated).toBe(true)
  })

  it('does not close when the server no longer has an account that is on the screen', async () => {
    const ready = { ...base, problems: [], rows: base.rows.map(r => ({ ...r, balance: 1, active: 0, passive: 0, expense: 0 })) }
    const calls: string[] = []
    // the second account was deleted in another tab: the server returned the draft without it
    stubState(ready, url => { calls.push(url); return { ...ready, rows: [ready.rows[0]] } })
    renderScreen()
    fireEvent.click(await screen.findByRole('button', { name: 'Close June 2031' }))
    expect(await screen.findByText(/The list of accounts has changed/)).toBeInTheDocument()
    expect(calls).toEqual(['/api/month-close/2031-06/draft'])
    expect(screen.queryByLabelText('Balance: Deposit')).toBeNull()
  })

  it('keeps what was typed and says why when the draft cannot be saved', async () => {
    stubState(base, () => { throw new Error('boom') })
    renderScreen()
    const field = await screen.findByLabelText('Expense: Quillmark Bank')
    fireEvent.change(field, { target: { value: '700' } })
    fireEvent.blur(field)
    expect(await screen.findByText('Not saved: boom')).toBeInTheDocument()
    expect(field).toHaveValue('700')
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })

  it('saves what was typed without a connection as soon as it is back', async () => {
    let offline = true, calls = 0
    stubState(base, () => { calls += 1; if (offline) throw new Error('offline'); return base })
    renderScreen()
    const field = await screen.findByLabelText('Expense: Quillmark Bank')
    fireEvent.change(field, { target: { value: '700' } })
    fireEvent.blur(field)
    expect(await screen.findByText('Not saved: offline')).toBeInTheDocument()
    offline = false
    act(() => { window.dispatchEvent(new Event('online')) })
    await waitFor(() => expect(screen.queryByText(/^Not saved/)).toBeNull())
    expect(calls).toBe(2)
  })

  it('does not hammer the server after a failed save', async () => {
    let calls = 0
    stubState(base, () => { calls += 1; throw new Error('boom') })
    renderScreen()
    const unchanged = await screen.findByRole('button', { name: 'No changes: Quillmark Bank' })
    vi.useFakeTimers()
    try {
      fireEvent.click(unchanged)
      // the autosave after the pause fails…
      await act(() => vi.advanceTimersByTimeAsync(800))
      expect(screen.getByText('Not saved: boom')).toBeInTheDocument()
      // …and is not tried again by itself, however long the screen stays open
      await act(() => vi.advanceTimersByTimeAsync(60_000))
      expect(calls).toBe(1)
    } finally {
      vi.useRealTimers()
    }
  })

  it('reloads the queue when the server says the month is already closed', async () => {
    const ready = { ...base, problems: [], rows: base.rows.map(r => ({ ...r, balance: 1, active: 0, passive: 0, expense: 0 })) }
    let closed = false
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/close')) { closed = true; return jsonResponse({ error: { code: 'month_conflict' } }, 409) }
      if (init?.method === 'PUT') return jsonResponse(ready)
      return jsonResponse(closed ? { ...base, queue: ['2031-07'], month: '2031-07' } : ready)
    }))
    renderScreen()
    fireEvent.click(await screen.findByRole('button', { name: 'Close June 2031' }))
    expect(await screen.findByText('The month is already closed or already has entries. Refresh the page')).toBeInTheDocument()
    expect(await screen.findByRole('button', { name: 'Close July 2031' })).toBeInTheDocument()
  })

  it('asks before undoing a close', async () => {
    const calls: string[] = []
    stubState({ ...base, lastClosed: { month: '2031-05', reopenable: true } }, url => { calls.push(url); return base })
    renderScreen()
    fireEvent.click(await screen.findByRole('button', { name: 'Fix May' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }))
    expect(calls).toEqual([])
  })

  it('says when everything is closed and when the next month opens', async () => {
    stubState({ ...base, queue: [], month: null, rows: [], problems: [], nextOpensOn: '2031-11-01' })
    renderScreen()
    expect(await screen.findByText(/All months are closed/)).toBeInTheDocument()
    expect(screen.getByText(/from November 1/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Close / })).toBeNull()
  })

  it('with every month closed says that the last one does not add up, by the figure Overview leads here with', async () => {
    const s = makeSnapshot(), month = s.asOf.closedMonth!
    const at = (unexplained: number) => ({ ...s, capitalChange: [{ month, change: 0, rows: { unexplained }, items: { noDeposits: [{ name: 'Fund', member: '', amount: 1000 }] } }] }) as unknown as typeof s
    stubState({ ...base, queue: [], month: null, rows: [], problems: [], nextOpensOn: '2031-11-01', lastClosed: { month, reopenable: true } })
    const { unmount } = renderAdmin(<DataPage screen={MonthCloseView} />, { dashboard: true, client: freshClient(at(-400_000)) })
    await screen.findByText(/All months are closed/)
    expect(document.querySelector('.close-done__gap')).toHaveTextContent(/does not add up by \$401,000\. Fix$/)
    fireEvent.click(screen.getByRole('button', { name: 'Fix' }))
    expect(await screen.findByRole('dialog')).toHaveTextContent(/^Fix /)
    unmount()
    renderAdmin(<DataPage screen={MonthCloseView} />, { dashboard: true, client: freshClient(at(1000)) })
    await screen.findByText(/All months are closed/)
    expect(document.querySelector('.close-done__gap')).toBeNull()
  })

  it('with every month closed leads to splitting what the last one left without a category, the undo quiet beside it', async () => {
    const closed = { ...base, queue: [], month: null, rows: [], problems: [], nextOpensOn: '2031-08-01', lastClosed: { month: '2031-06', reopenable: true } }
    const snapshot = makeSnapshot()
    const flow = snapshot.cashflow.closedMonth!
    const split = { ...snapshot, spending: { ...snapshot.spending, months: [] }, income: { ...snapshot.income, months: [] } }
    const nothing = { ...split, cashflow: { ...split.cashflow, closedMonth: { ...flow, income: 0, expense: 0 }, rows: [] } }
    stubState(closed)
    const { unmount } = renderAdmin(<DataPage screen={MonthCloseView} />, { dashboard: true, client: freshClient(split) })
    const main = await screen.findByRole('link', { name: /^Split .+ of June$/ })
    expect(main).toHaveClass('btn--primary')
    expect(main).toHaveAttribute('href', '/cashflow/categories?month=2031-06')
    expect(screen.getByRole('button', { name: 'Fix June' })).toHaveClass('btn--quiet')
    unmount()
    renderAdmin(<DataPage screen={MonthCloseView} />, { dashboard: true, client: freshClient(nothing) })
    expect(await screen.findByRole('button', { name: 'Fix June' })).toHaveClass('btn--quiet')
    expect(document.querySelectorAll('.close-done .btn')).toHaveLength(1)
  })

  it('offers old incomplete months as an optional list', async () => {
    stubState({ ...base, incomplete: [{ month: '2031-03', missing: 2 }] })
    renderScreen()
    expect(await screen.findByText('Older months you can complete')).toBeInTheDocument()
    expect(screen.getByText(/March 2031: data missing for 2 accounts/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '“Accounts”' })).toHaveAttribute('href', '/accounts')
  })

  it('on an empty database asks for the first account', async () => {
    stubState({ ...base, queue: ['2031-09'], month: '2031-09', rows: [], hints: {}, problems: [{ key: '', name: '', member: '', problem: { code: 'no_accounts' as const } }] })
    renderScreen()
    expect(await screen.findByText(/Add an account to close/)).toBeInTheDocument()
  })
})

describe('Month-close action bar', () => {
  it('keeps the blue fill: closing a month is a commit action', async () => {
    stubState(base)
    renderScreen()
    expect(await screen.findByRole('button', { name: 'Close ' + fmtMonth('2031-06') })).toHaveClass('btn--primary')
  })

  it('beside the accounts stand the share, the accounts left, the change, the save state, and a blocked but focusable Close', async () => {
    stubState({ ...base, totals: [{ currency: 'RUB', income: 1200, expense: 50.5, balanceChange: 300 }, { currency: 'USD', income: 0, expense: 0, balanceChange: -10 }] })
    renderScreen()
    const close = await screen.findByRole('button', { name: 'Close June 2031' })
    const side = screen.getByRole('complementary', { name: 'Month totals' })
    expect(side).toContainElement(close)
    expect(side.querySelector('.figure-meter')).toHaveTextContent('0%filled, 0 of 2 accounts')
    expect([...side.querySelectorAll('dt')].map(x => x.textContent)).toEqual(['Added since May', 'Down since May'])
    expect([...side.querySelectorAll('dd')].map(x => x.textContent)).toEqual(['+' + fmtCurrency(300, 'RUB'), fmtCurrency(-10, 'USD')])
    expect(within(side).getByText('Changes save on their own')).toHaveClass('close-status')
    expect(close).toHaveClass('btn--primary')
    // an account left puts the cursor in its field
    fireEvent.click(within(side).getByRole('button', { name: 'Deposit' }))
    expect(screen.getByLabelText('Balance: Deposit')).toHaveFocus()
    // blocked: focusable, aria-disabled, its reason read out; a press does nothing
    expect(close).not.toBeDisabled()
    expect(close).toHaveAttribute('aria-disabled', 'true')
    expect(close).toHaveAccessibleDescription(/^Fill in every account to close June 2031/)
    expect(closable(close)).toBe(false)
    fireEvent.click(close)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.querySelector('.close-bar')).toBeNull()
  })

  it('names six accounts left and counts the rest', async () => {
    stubState({ ...base, rows: Array.from({ length: 9 }, (_, i) => account(`Account ${i + 1}`)), problems: [] })
    renderScreen()
    const side = await screen.findByRole('complementary', { name: 'Month totals' })
    expect(within(side).getAllByRole('listitem').map(x => x.textContent)).toEqual([...Array.from({ length: 6 }, (_, i) => `Account ${i + 1}`), 'and 3 more'])
  })

  it('on a narrow screen one bar at the foot holds the progress, the accounts left under its count, and the close', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 1359px)', addEventListener: () => {}, removeEventListener: () => {} }))
    stubState(base)
    renderScreen()
    const bar = await screen.findByRole('region', { name: 'Month totals' })
    expect(bar).toHaveClass('close-bar')
    expect(bar.querySelector<HTMLElement>('.progress-track > i')!.style.width).toBe('0%')
    expect(bar).not.toHaveTextContent('Deposit')
    fireEvent.click(within(bar).getByRole('button', { name: '0 of 2 accounts filled' }))
    const left = within(bar).getByRole('group', { name: 'Left to fill in' })
    expect(within(left).getAllByRole('button').map(b => b.textContent)).toEqual(['Quillmark Bank', 'Deposit'])
    fireEvent.click(within(left).getByRole('button', { name: 'Deposit' }))
    expect(screen.getByLabelText('Balance: Deposit')).toHaveFocus()
    expect(within(bar).queryByRole('group', { name: 'Left to fill in' })).toBeNull()
    expect(within(bar).getByRole('button', { name: 'Close June 2031' })).toHaveClass('btn--primary')
    expect(document.querySelector('.close-side')).toBeNull()
    expect(document.querySelector('.figure-meter')).toBeNull()
  })

  it('draws no bar with no rows and no totals', async () => {
    stubState({ ...base, rows: [], totals: [] })
    renderScreen()
    await screen.findByRole('button', { name: 'Add accounts' })
    expect(screen.queryByRole('region', { name: 'Month totals' })).toBeNull()
  })

  it('offers “Retry” only after a failed save; on a phone it is a text button', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(max-width: 640px)' || query === '(max-width: 1359px)', addEventListener: () => {}, removeEventListener: () => {} }))
    stubState(base, () => { throw new Error('offline') })
    renderScreen()
    const input = await screen.findByLabelText('Balance: Quillmark Bank')
    expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull()
    fireEvent.change(input, { target: { value: '5' } })
    fireEvent.blur(input)
    expect(await screen.findByRole('button', { name: 'Retry' })).toHaveClass('btn--quiet')
    // the failed save is drawn on the phone; why the close is off is only read out
    expect(screen.getByRole('alert').closest('.close-status')).not.toHaveClass('close-status--quiet')
    const close = screen.getByRole('button', { name: 'Close June' })
    expect(close).toHaveAccessibleDescription(/^Fill in every account/)
  })

  it('masks the month’s change in privacy mode', async () => {
    stubPrivacyOn()
    stubState({ ...base, totals: [{ currency: 'RUB', income: 1200, expense: 50.5, balanceChange: 300 }] })
    renderAdmin(<DataPage screen={MonthCloseView} />, { dashboard: true })
    const side = await screen.findByRole('complementary', { name: 'Month totals' })
    expect(side.querySelector('dd')).toHaveTextContent(/^•••$/)
  })

  const check = { currency: 'RUB', accounts: 2, income: 500, expense: 100, loans: 50, early: 0, borrowed: 0, bought: 0, expected: 350, actual: 300, gap: 50, material: true, depositsUnknown: false }
  const sum = async () => (await screen.findByRole('heading', { name: 'Does June add up?' })).closest('section')!
  it('says by how much the month does not add up, and what may be missing', async () => {
    stubState({ ...base, check })
    renderScreen()
    const card = await sum()
    expect(card).toHaveTextContent('Loan payments')
    expect(card).not.toHaveTextContent('Early loan payments')
    expect(within(card).getByText('Does not add up by').parentElement).toHaveClass('close-check-sum__gap--wrong')
    expect(within(card).getByText(/^An expense may be missing/)).toBeInTheDocument()
    // said by the close button too only once no account is left
    expect(screen.queryByRole('button', { name: /^Does not add up by/ })).toBeNull()
  })

  it('a new loan and a property bought are lines of the sum', async () => {
    stubState({ ...base, check: { ...check, borrowed: 400, bought: 300 } })
    renderScreen()
    const card = await sum()
    expect(card).toHaveTextContent(/New loan₽400Property bought−₽300/)
  })

  it.each([
    ['a loan paid straight to the seller, over unknown deposits', { borrowed: 400, gap: 400, depositsUnknown: true }, 'Perhaps the new loan’s money never came to these accounts.'],
    ['a purchase paid past the accounts', { bought: 300, gap: -300 }, 'Perhaps the purchase was not paid from these accounts.'],
    ['a loan too small for the gap', { borrowed: 10, gap: 400 }, 'An expense may be missing.'],
    ['a loan that moves the gap the other way', { borrowed: 400, gap: -400 }, 'Some income may be missing.'],
  ])('the hint: %s', async (_, over, text) => {
    stubState({ ...base, check: { ...check, ...over } })
    renderScreen()
    expect(await sum()).toHaveTextContent(text)
  })

  it('names the new account the gap most likely comes from', async () => {
    stubState({ ...base, check: { ...check, gap: -50, suspect: { name: 'Orb Savings', why: 'new' } } })
    renderScreen()
    expect(await sum()).toHaveTextContent('Most likely the new account “Orb Savings”: its money was there before.')
  })

  it('a full month that does not add up says so beside the close button', async () => {
    stubState({ ...base, check, problems: [], rows: base.rows.map(r => ({ ...r, balance: 1, active: 0, passive: 0, expense: 0 })) })
    renderScreen()
    expect(await screen.findByRole('button', { name: `Does not add up by ${fmtCurrency(50, 'RUB')}` })).toBeInTheDocument()
    expect(closable(screen.getByRole('button', { name: 'Close June 2031' }))).toBe(true)
  })

  it.each([
    [{ ...check, accounts: 1 }, 'Difference so far'],
    [{ ...check, gap: 0, material: false }, 'It adds up'],
    [{ ...check, gap: 2, material: false }, 'Does not add up by'],
  ])('does not warn about an unfinished month or a small difference', async (value, label) => {
    stubState({ ...base, check: value })
    renderScreen()
    const card = await sum()
    expect(within(card).getByText(label).parentElement).not.toHaveClass('close-check-sum__gap--wrong')
    expect(within(card).queryByText(/may be missing/)).toBeNull()
  })

  it.each(['12', '12.'])('warns before discarding numeric input %s when reopening before autosave', async value => {
    stubState({ ...base, lastClosed: { month: '2031-05', reopenable: true } }, () => base)
    renderScreen()
    const input = await screen.findByLabelText('Balance: Quillmark Bank')
    typeText(input, value)
    fireEvent.click(screen.getByRole('button', { name: 'Fix May' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Unsaved changes may be lost')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(input).toHaveValue(value)
  })

  it('reopens with a neutral confirmation, not a deletion one', async () => {
    stubState({ ...base, lastClosed: { month: '2031-05', reopenable: true } }, () => base)
    renderScreen()
    fireEvent.click(await screen.findByRole('button', { name: 'Fix May' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Open the month' })).toHaveClass('btn--primary')
    expect(dialog.querySelector('.tabler-icon-trash')).toBeNull()
  })
})


it('close sends the saved revision and keeps the visible draft when close conflicts', async () => {
  const ready = { ...base, problems: [], rows: base.rows.map(r => ({ ...r, balance: 777, active: 0, passive: 0, expense: 0 })) }
  let reads = 0
  const requests: { url: string; body: unknown }[] = []
  vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === '/api/spending') return jsonResponse({ categories: [], accounts: [], sources: [] })
    if (url === '/api/month-close' && !init?.method) { reads++; return jsonResponse(ready) }
    requests.push({ url, body: JSON.parse(String(init?.body)) })
    if (url.endsWith('/draft')) return jsonResponse({ ...ready, draftRevision: 'saved-revision' })
    return jsonResponse({ error: { code: 'draft_conflict' } }, 409)
  }))
  renderScreen()
  fireEvent.click(await screen.findByRole('button', { name: 'Close June 2031' }))
  await screen.findAllByText(/The saved draft changed/)
  expect(requests).toEqual([
    { url: '/api/month-close/2031-06/draft', body: { rows: ready.rows, loans: [], expectedRevision: ready.draftRevision } },
    { url: '/api/month-close/2031-06/close', body: { expectedRevision: 'saved-revision' } },
  ])
  expect(reads).toBe(1)
  expect(screen.getByLabelText('Balance: Quillmark Bank')).toHaveValue('777')
})

it('reopen ignores duplicate submissions and clears its pending state after failure', async () => {
  const gate = deferred<Response>()
  let m!: ReturnType<typeof useMonthClose>
  function Harness() { m = useMonthClose(); return null }
  let writes = 0
  vi.stubGlobal('fetch', vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
    if (init?.method === 'POST') { writes++; return writes === 1 ? gate.promise : jsonResponse(base) }
    return jsonResponse(base)
  }))
  renderAdmin(<Harness />)
  await waitFor(() => expect(m.loaded).toBe(true))
  let first!: Promise<unknown>
  act(() => { first = m.reopen('2031-05'); void m.reopen('2031-05') })
  await waitFor(() => expect(writes).toBe(1))
  expect(m.reopening).toBe(true)
  await act(async () => { gate.resolve(jsonResponse({ error: 'offline' }, 500)); await first })
  expect(m.reopening).toBe(false)
  await act(async () => { await m.reopen('2031-05') })
  expect(writes).toBe(2)
  expect(m.reopening).toBe(false)
})


describe('the month just closed', () => {
  const check = { currency: 'USD', accounts: 2, income: 500, expense: 100, loans: 50, early: 0, borrowed: 0, bought: 0, expected: 350, actual: 300, gap: -50, material: true, depositsUnknown: false }
  const filled = { ...base, problems: [], rows: base.rows.map(r => ({ ...r, balance: 4321, active: 25, passive: 0, expense: 0 })) }
  const change = { month: '2031-06', start: 135000, end: 136673, rows: {} } as unknown as FinanceSnapshot['capitalChange'][number]
  const closedSnapshot = makeSnapshot({ capitalChange: [change] })
  const before = makeSnapshot({ history: makeSnapshot().history.slice(0, 1) })
  /** Nothing left to close, June the last closed */
  const done: MonthCloseState = { ...base, queue: [], month: null, rows: [], nextOpensOn: '2031-08-01', lastClosed: { month: '2031-06', reopenable: true } }

  async function closeJune({ ready = filled as MonthCloseState, next = done, snapshot = () => jsonResponse(closedSnapshot) as Response | Promise<Response>, calls = [] as string[], cached = before } = {}) {
    stubState(ready, url => { calls.push(url); return url.endsWith('/close') ? next : ready }, undefined, null, snapshot)
    renderAdmin(<DataPage screen={MonthCloseView} />, { dashboard: true, client: snapshotClient(cached) })
    fireEvent.click(await screen.findByRole('button', { name: 'Close June 2031' }))
    return (await screen.findByRole('link', { name: 'View results' })).closest('section')!
  }

  it('says its net worth and the change once the snapshot has the month, and repeats nothing just typed', async () => {
    const answer = deferred<void>()
    const card = await closeJune({ snapshot: () => answer.promise.then(() => jsonResponse(closedSnapshot)) })
    expect(card.querySelector('.skeleton')).toBeInTheDocument()
    expect(card).not.toHaveTextContent('$')
    await act(async () => { answer.resolve() })
    expect(await within(card).findByText('$136,673')).toBeInTheDocument()
    expect(card).toHaveTextContent('family net worth, +$1,673 for the month')
    expect(card.querySelector('.skeleton')).toBeNull()
    expect(card).not.toHaveTextContent(/Account balances|Income|Expenses|4,321|can be closed/)
  })

  it('does not show the old figure of a month closed again until the new one arrives', async () => {
    const card = await closeJune({ snapshot: () => new Promise(() => {}), cached: closedSnapshot })
    expect(card).not.toHaveTextContent('136,673')
  })

  it('without a change says the net worth alone', async () => {
    const card = await closeJune({ snapshot: () => jsonResponse(makeSnapshot()) })
    expect(await within(card).findByText('$136,673')).toBeInTheDocument()
    expect(within(card).getByText('family net worth')).toBeInTheDocument()
  })

  it.each([
    ['an incomplete net worth', () => jsonResponse({ ...closedSnapshot, capitalCoverage: closedSnapshot.capitalCoverage.map(c => ({ ...c, capitalKnown: false, assetsKnown: false })) })],
    ['a failed load', () => jsonResponse({ error: 'x' }, 500)],
  ])('%s is not named', async (_, snapshot) => {
    // the cache holds the figure of an earlier close: a failed load must not bring it back
    const card = await closeJune({ snapshot, cached: closedSnapshot })
    await waitFor(() => expect(card.querySelector('.skeleton')).toBeNull(), { timeout: 4000 })
    expect(card).not.toHaveTextContent('136,673')
    expect(within(card).getByRole('link', { name: 'View results' })).toBeInTheDocument()
  })

  it('leads on to splitting what has no category, quietly beside the results', async () => {
    const split = { ...closedSnapshot, spending: { ...closedSnapshot.spending, months: [] }, income: { ...closedSnapshot.income, months: [] } }
    const card = await closeJune({ snapshot: () => jsonResponse(split) })
    expect(await within(card).findByRole('link', { name: /^Split .+ of June$/ })).toHaveClass('btn--ghost')
  })

  it('a month that adds up offers the undo', async () => {
    const card = await closeJune()
    expect(within(card).getByRole('button', { name: 'Fix June' })).toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: 'Fix' })).toBeNull()
  })

  it.each([
    ['every month closed', done],
    ['the next month open', { ...base, queue: ['2031-07'], month: '2031-07', lastClosed: { month: '2031-06', reopenable: true } }],
  ])('with %s a material gap stays, and Fix reopens the closed month in place of the undo', async (_, next) => {
    const calls: string[] = []
    const card = await closeJune({ ready: { ...filled, check }, next, calls })
    expect(card).toHaveTextContent('Does not add up by $50')
    expect(screen.queryByRole('button', { name: 'Fix June' })).toBeNull()
    fireEvent.click(within(card).getByRole('button', { name: 'Fix' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Open the month' }))
    await waitFor(() => expect(calls.at(-1)).toBe('/api/month-close/2031-06/reopen'))
  })

  it('a gap in a month that cannot be reopened is said without Fix', async () => {
    const card = await closeJune({ ready: { ...filled, check }, next: { ...base, month: '2031-07', lastClosed: { month: '2031-10', reopenable: false } } })
    expect(card).toHaveTextContent('Does not add up by $50')
    expect(within(card).queryByRole('button', { name: 'Fix' })).toBeNull()
    expect(within(card).getByRole('link', { name: 'View results' })).toHaveAttribute('href', '/?month=2031-06')
  })

  it('privacy hides the net worth, its change and the gap', async () => {
    stubPrivacyOn()
    const card = await closeJune({ ready: { ...filled, check } })
    await waitFor(() => expect(card).toHaveTextContent('family net worth'))
    expect(card).toHaveTextContent('Does not add up by •••')
    expect(card.outerHTML).not.toMatch(/136,?673|1,?673|\$50/)
  })

  it('in Russian the amounts are whole roubles', async () => {
    await withLanguage('ru-RU', async () => {
      stubState(filled, url => url.endsWith('/close') ? done : filled, undefined, null, () => jsonResponse({ ...closedSnapshot, baseCurrency: 'RUB' }))
      renderScreen()
      fireEvent.click(await screen.findByRole('button', { name: ru('data.close.closeMonth', { month: fmtMonth('2031-06') }) }))
      const card = (await screen.findByRole('link', { name: ru('data.close.viewResults') })).closest('section')!
      await waitFor(() => expect(card.textContent!.replace(/\u00a0/g, ' ')).toContain(`136 673 ₽${ru('data.close.resultNetWorthChange', { change: '+1 673 ₽' })}`))
    })
  })
})
