import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { vi, describe, it, expect, beforeEach } from 'vitest'
import { AvailabilityPanel } from '../../src/components/finance/AvailabilityPanel'
import { PrivacyContext } from '../../src/lib/privacy'
import { renderAdmin, testClient } from '../helpers/render'
import { jsonResponse } from '../helpers/http'
import { makeSnapshot } from '../helpers/snapshot'
import type { AccountValue, FinanceSnapshot } from '../../src/domain/types'
import { moneyAtHand, type AvailabilityAssessment } from '../../src/domain/availability'
import { emergencyMonths } from '../../src/domain/cashflow'

const state = vi.hoisted(() => ({ canEdit: true }))
let spending: { months: number; expensePerMonth: number }
vi.mock('../../src/lib/rights', () => ({ useCan: () => state.canEdit }))

const MONTH = '2031-06'
const checking: AccountValue = { name: 'Checking', member: 'Robin', class: 'bank', currency: 'USD', value: 10000, valueBase: 10000 }
const savings: AccountValue = { name: 'Savings', member: 'Noa', class: 'bank', currency: 'EUR', value: 5000, valueBase: 5500 }
const pension: AccountValue = { name: 'Pension', member: 'Robin', class: 'other', currency: 'USD', value: 20000, valueBase: 20000 }
const of = (a: AccountValue, over: Partial<AvailabilityAssessment> = {}): AvailabilityAssessment =>
  ({ month: MONTH, name: a.name, member: a.member, currency: a.currency, balance: a.value, available: true, reserve: 0, goals: 0, commitments: 0, ...over })
const confirmed = () => [of(checking, { commitments: 2000 }), of(savings, { reserve: 4000, goals: 1000 }), of(pension, { available: false })]

let stored: AvailabilityAssessment[] = []
let failPut: string | null = null
const writes: { method: string; body: AvailabilityAssessment }[] = []
function serve() {
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (!String(url).startsWith('/api/availability')) return new Promise<Response>(() => {})
    const method = init?.method ?? 'GET'
    if (method === 'GET') return jsonResponse({ assessments: stored })
    const body = JSON.parse(String(init!.body)) as AvailabilityAssessment
    writes.push({ method, body })
    if (failPut) return jsonResponse({ error: failPut }, 409)
    const same = (a: AvailabilityAssessment) => a.month === body.month && a.name === body.name && a.member === body.member
    stored = method === 'PUT' ? [...stored.filter(a => !same(a)), body] : stored.filter(a => !same(a))
    return jsonResponse({ ok: true })
  }))
}

function snap(accounts: AccountValue[] = [checking, savings, pension], over: Partial<FinanceSnapshot> = {}): FinanceSnapshot {
  const base = makeSnapshot(over)
  // what the server would say of the stored answers
  const atHand = moneyAtHand(accounts, stored, MONTH)?.amount ?? null
  const months = atHand === null || spending.months === 0 ? null : emergencyMonths(atHand, spending.expensePerMonth)
  return { ...base, moneyAtHand: atHand, health: { composite: null, metrics: { emergency_months: { value: months && Math.round(months * 100) / 100, zone: null } } }, members: ['Robin', 'Noa'], cashflow: { ...base.cashflow, avg12m: { ...base.cashflow.avg12m, ...spending } }, capital: { ...base.capital!, accounts }, warnings: [], capitalCoverage: [{ month: MONTH, assetsKnown: true, liquidKnown: true, capitalKnown: true, missingAccounts: [] }] }
}
const draw = async (snapshot = snap(), { hidden = false } = {}) => {
  const client = testClient()
  const view = renderAdmin(<PrivacyContext.Provider value={{ hidden, toggle() {} }}><AvailabilityPanel snapshot={snapshot} /></PrivacyContext.Provider>, { client })
  await screen.findByRole('heading', { name: /Accounts for/ })
  await waitFor(() => expect(client.isFetching()).toBe(0))
  return { ...view, client }
}
const hero = () => screen.getByRole('complementary', { name: 'Money on the accounts' })
const shares = () => document.querySelector<HTMLElement>('.avail-shares')!
const figure = () => hero().querySelector('.side-split__figure')
const row = (name: string) => screen.getByRole('listitem', { name })

beforeEach(() => { state.canEdit = true; spending = { months: 3, expensePerMonth: 2000 }; stored = confirmed(); failPut = null; writes.length = 0; serve() })

describe('the hero, confirmed', () => {
  it('calls nothing free while the money at once, goals and payments left out, is under three months of expenses', async () => {
    spending = { months: 1, expensePerMonth: 6000 }
    await draw()
    const h = within(hero())
    expect(h.getByText('Available at once')).toBeInTheDocument()
    expect(figure()).toHaveTextContent('$15,500')
    expect(h.getByText(/not promised to goals or payments covers 2.1 mo of expenses. No money is free yet: an emergency fund of 3 mo is \$18,000/)).toBeInTheDocument()
    expect(h.getByText('A month of expenses is counted as in Financial health: $6,000.')).toBeInTheDocument()
    expect(h.queryByText(/^Free/)).toBeNull()
    expect(within(shares()).getByText('Not set aside')).toBeInTheDocument()
    expect(within(shares()).getByRole('img', { name: /Not set aside \$8,000/ })).toBeInTheDocument()
  })
  it('with nothing set aside says the same without the empty parts', async () => {
    stored = []
    spending = { months: 1, expensePerMonth: 6000 }
    await draw(snap([checking, savings]))
    const h = within(hero())
    expect(h.getByText('On the accounts')).toBeInTheDocument()
    expect(h.getByText(/This is all you have in reserve: it covers 2.6 mo of expenses/)).toBeInTheDocument()
    expect(document.querySelector('.avail-flow')).toBeNull()
    expect(document.querySelector('.avail-mini')).toBeNull()
  })
  it('with nothing set aside and no known expenses claims neither months nor free money', async () => {
    stored = []
    spending = { months: 0, expensePerMonth: 0 }
    await draw(snap([checking, savings]))
    expect(within(hero()).getByText('On the accounts')).toBeInTheDocument()
    expect(within(hero()).getByText(/there are no expenses for the closed months/)).toHaveClass('note')
    expect(hero()).not.toHaveTextContent(/ mo |Free|free/)
  })

  it('shows the free amount, its months of usual expenses and the two minis', async () => {
    await draw()
    const h = within(hero())
    expect(h.getByText('Free')).toBeInTheDocument()
    expect(figure()).toHaveTextContent('$8,000')
    expect(h.getByText(/committed payments: 4 mo of usual expenses/)).toBeInTheDocument()
    expect(shares().querySelector('.avail-mini')).toHaveTextContent('Set aside for the cushion$4,400')
    expect(within(shares()).getByText('2.2 mo of expenses, goal 3 mo')).toBeInTheDocument()
    expect(shares().querySelector('.avail-mini')).toHaveTextContent('Can be taken at once and is not promised$12,400')
    expect(within(shares()).getByText('lasts 6.2 mo, as in Financial health')).toBeInTheDocument()
  })
  it('puts the months beside the money they are counted from', async () => {
    const s = snap()
    s.health!.metrics.emergency_months!.value = 9.9
    await draw({ ...s, moneyAtHand: 12345 })
    const mini = shares().querySelector('.avail-mini')
    expect(mini).toHaveTextContent('Can be taken at once and is not promised$12,345')
    expect(mini).toHaveTextContent('lasts 9.9 mo, as in Financial health')
    expect(mini).not.toHaveTextContent('$15,500')
  })
  it('leaves the months out without known expenses', async () => {
    spending = { months: 0, expensePerMonth: 0 }
    await draw(snap())
    const h = within(hero())
    expect(h.getByText('What you can spend without touching the cushion, goals and committed payments.')).toBeInTheDocument()
    expect(h.queryByText(/mo of usual expenses/)).toBeNull()
    expect(h.getByText(/there are no expenses for the closed months/)).toHaveClass('note')
  })
  it('draws the five parts in order, wide by amount, and a legend that sums to the total', async () => {
    await draw()
    expect(within(shares()).getByText('$35,500 in all')).toBeInTheDocument()
    const segments = [...document.querySelectorAll<HTMLElement>('.avail-flow__bar > i')]
    expect(segments.map(s => s.dataset.part)).toEqual(['unavailable', 'reserve', 'goals', 'commitments', 'free'])
    expect(segments.map(s => s.style.flexGrow)).toEqual(['20000', '4400', '1100', '2000', '8000'])
    const amounts = [...document.querySelectorAll('.avail-legend td.num:not(.avail-legend__share)')].map(td => Number(td.textContent!.replace(/[$,]/g, '')))
    expect(amounts.reduce((s, a) => s + a, 0)).toBe(35500)
    expect([...document.querySelectorAll('.avail-legend__why')].map(e => e.textContent)).toEqual([
      'Other: invested or locked', 'on Savings compare in Financial health', 'on Savings goal progress is entered separately', 'on Checking'])
  })
  it('masks every amount and drops the proportions in privacy mode', async () => {
    await draw(undefined, { hidden: true })
    expect(screen.queryByText('$8,000')).toBeNull()
    expect(screen.queryByText(/\$|%| mo /)).toBeNull()
    // the card itself tells whether the money covers the goal
    expect(shares()).toBeNull()
    expect(screen.getAllByText('•••').length).toBeGreaterThan(3)
  })
})

describe('the hero, waiting', () => {
  beforeEach(() => { stored = confirmed().filter(a => a.name !== 'Pension') })
  it('sums the accounts already counted, says how many they are and asks about the first one left', async () => {
    await draw()
    const h = within(hero())
    expect(figure()).toHaveTextContent('$15,500')
    expect(h.getByText('2 of 3 accounts counted')).toBeInTheDocument()
    expect(h.getByRole('heading', { name: 'Still to answer' })).toBeInTheDocument()
    expect(h.getByText('Pension: can you take this money at once?')).toBeInTheDocument()
    expect(h.getByRole('button', { name: 'Answer' })).toHaveClass('btn--primary')
  })
  it('the button opens the first unconfirmed account, focuses its editor and steps back from primary', async () => {
    await draw()
    fireEvent.click(within(hero()).getByRole('button', { name: 'Answer' }))
    const editor = within(row('Pension')).getByRole('form', { name: 'Answer: Pension' })
    expect(editor.contains(document.activeElement)).toBe(true)
    expect(within(hero()).getByRole('button', { name: 'Answer' })).toHaveClass('btn--ghost')
  })
  it('viewers get no button', async () => {
    state.canEdit = false
    await draw()
    expect(within(hero()).queryByRole('button')).toBeNull()
  })
})

describe('the account rows', () => {
  const state = (name: string) => row(name).querySelector('.avail-row__value')
  const caption = (name: string) => row(name).querySelector('.avail-row__caption')?.textContent
  it('draws each account in the base currency with a tick, its own amount and its caption', async () => {
    await draw()
    expect(state('Checking')).toHaveTextContent(/^\$10,000Change$/)
    expect(within(row('Checking')).getByRole('img', { name: 'counted' })).toBeInTheDocument()
    expect(within(row('Checking')).getByText('Robin')).toBeInTheDocument()
    expect(caption('Checking')).toBe('$2,000 is not to be touched: commitments answered in June 2031, we will ask again in December 2031')
    expect(state('Savings')).toHaveTextContent('$5,500')
    expect(within(row('Savings')).getByText('€5,000')).toBeInTheDocument()
    expect(caption('Savings')).toContain('€5,000 is not to be touched: cushion, goals')
    expect(caption('Pension')).toBe('answered in June 2031, we will ask again in December 2031')
    expect(state('Pension')).toHaveTextContent('Not available')
    expect(state('Pension')!.querySelector('.avail-row__waits')).toBeNull()
    expect(screen.queryByText(/accounts counted/)).toBeNull()
    expect(within(row('Pension')).getByRole('button', { name: 'Change Pension' })).toBeInTheDocument()
  })
  it('an overdrawn bank account comes off the free money and says so; a confirmed one without a rate blocks the totals', async () => {
    const overdraft: AccountValue = { name: 'Overdraft', member: 'Noa', class: 'bank', currency: 'USD', value: -300, valueBase: -300 }
    const view = await draw(snap([checking, savings, pension, overdraft]))
    expect(within(shares()).getByText('$35,200 in all')).toBeInTheDocument()
    expect(figure()).toHaveTextContent('$7,700')
    expect(within(hero()).getByText('The debt of $300 on the bank accounts is taken off.')).toBeInTheDocument()
    expect(state('Overdraft')).toHaveTextContent('Negative balance')
    expect(caption('Overdraft')).toBe('a debt: taken off the money at hand')
    expect(within(row('Overdraft')).queryByRole('button')).toBeNull()
    view.unmount()
    await draw(snap([checking, { ...savings, valueBase: null }, pension]))
    expect(figure()).toHaveTextContent('$10,000')
    expect(within(hero()).getByText('2 of 3 accounts counted')).toBeInTheDocument()
    expect(within(hero()).getByRole('status')).toHaveTextContent('The calculation needs the account currency’s exchange rate')
    expect(state('Savings')).toHaveTextContent('€5,000No exchange rate')
    expect(caption('Savings')).toBe('not counted until the month\'s exchange rate is known')
    expect(document.querySelector('.avail-flow')).toBeNull()
  })
  it('base EUR with USD accounts: the figures and the rows in EUR, each account\'s own amount under its name', async () => {
    const usd = (a: AccountValue): AccountValue => ({ ...a, valueBase: a.valueBase === null ? null : a.value * (a.currency === 'USD' ? 0.9 : 1) })
    await draw(snap([checking, { ...savings, valueBase: 5000 }, pension].map(usd), { baseCurrency: 'EUR' }))
    expect(figure()).toHaveTextContent('€7,200')
    expect(within(shares()).getByText('€32,000 in all')).toBeInTheDocument()
    expect(state('Checking')).toHaveTextContent('€9,000')
    expect(within(row('Checking')).getByText('$10,000')).toBeInTheDocument()
    expect(caption('Checking')).toContain('$2,000 is not to be touched: commitments')
  })
  it('an earlier answer holds, whatever the balance since, and prefills the editor', async () => {
    stored = [...confirmed().filter(a => a.name !== 'Savings'), of(savings, { month: '2031-02', balance: 4800, reserve: 4000, goals: 800 })]
    await draw()
    expect(caption('Savings')).toBe('€4,800 is not to be touched: cushion, goals answered in February 2031, we will ask again in August 2031')
    expect(screen.queryByText(/Is it still so/)).toBeNull()
    fireEvent.click(within(row('Savings')).getByRole('button', { name: 'Change Savings' }))
    expect(within(row('Savings')).getByRole('textbox', { name: 'Cushion (EUR)' })).toHaveValue('4,000')
  })
  it('says nothing was set aside, with the goal', async () => {
    stored = confirmed().filter(a => a.name !== 'Savings')
    await draw()
    expect(within(shares()).getByText('you have not set anything aside; goal 3 mo')).toBeInTheDocument()
  })
  it('an answer that no longer fits the balance says so in its own caption', async () => {
    stored = [...confirmed().filter(a => a.name !== 'Savings'), of(savings, { reserve: 6000 })]
    await draw()
    expect(row('Savings').querySelector('.avail-row__caption')).toHaveTextContent('more is set aside than the account holds: answer again')
    expect(state('Savings')!.querySelector('.avail-row__waits')).toBeInTheDocument()
    expect(within(row('Savings')).queryByRole('img', { name: 'counted' })).toBeNull()
    expect(within(hero()).getByText('2 of 3 accounts counted')).toBeInTheDocument()
  })
})

describe('a bank account without an answer', () => {
  it('counts as available and offers to set part aside', async () => {
    stored = confirmed().filter(a => a.name === 'Pension')
    await draw()
    expect(figure()).toHaveTextContent('$15,500')
    expect(row('Savings').querySelector('.avail-row__caption')).toBeNull()
    expect(within(row('Savings')).getByRole('button', { name: 'Set part aside: Savings' })).toHaveTextContent('Set part aside')
  })
})

describe('the editor in the row', () => {
  beforeEach(() => { stored = confirmed().filter(a => a.name === 'Checking') })
  const open = (name: string) => fireEvent.click(within(row(name)).getByRole('button', { name: new RegExp(`^(Answer:|Change|Set part aside:) ${name}(, .*)?$`) }))
  const field = (name: string, label: string) => within(row(name)).getByRole('textbox', { name: label })
  const availableNow = (name: string) => fireEvent.click(within(row(name)).getByRole('button', { name: 'Available at once' }))
  it('hides the fields when the money is not available at once', async () => {
    await draw()
    open('Pension')
    fireEvent.click(within(row('Pension')).getByRole('button', { name: 'Not available: invested, locked' }))
    expect(within(row('Pension')).queryByRole('textbox')).toBeNull()
    fireEvent.click(within(row('Pension')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(writes).toHaveLength(1))
    expect(writes[0]).toEqual({ method: 'PUT', body: of(pension, { available: false }) })
  })
  it('counts the free rest live and refuses more set aside than the balance', async () => {
    await draw()
    open('Savings')
    availableNow('Savings')
    fireEvent.change(field('Savings', 'Cushion (EUR)'), { target: { value: '4000' } })
    expect(row('Savings').querySelector('.avail-ed__left')).toHaveTextContent('Free on the account€1,000of €5,000')
    fireEvent.change(field('Savings', 'Goals (EUR)'), { target: { value: '2000' } })
    expect(row('Savings').querySelector('.avail-ed__left')).toHaveClass('is-bad')
    expect(row('Savings').querySelector('.avail-ed__left')).toHaveTextContent('−€1,000more set aside than the balance')
    expect(within(row('Savings')).getByRole('button', { name: 'Save' })).toBeDisabled()
  })
  it('saves, keeps the server\'s answer and opens the next unconfirmed account; a failed save keeps the editor open', async () => {
    await draw()
    open('Savings')
    availableNow('Savings')
    fireEvent.change(field('Savings', 'Cushion (EUR)'), { target: { value: '4000' } })
    failPut = 'Balance changed on another device'
    fireEvent.click(within(row('Savings')).getByRole('button', { name: 'Save' }))
    expect(await within(row('Savings')).findByRole('alert')).toHaveTextContent('Balance changed on another device')
    expect(within(row('Savings')).getByRole('form')).toBeInTheDocument()
    failPut = null
    fireEvent.click(within(row('Savings')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(within(row('Pension')).getByRole('form', { name: 'Answer: Pension' })).toBeInTheDocument())
    expect(within(row('Savings')).queryByRole('form')).toBeNull()
    expect(writes.at(-1)!.body).toEqual(of(savings, { reserve: 4000 }))
    await waitFor(() => expect(row('Savings').querySelector('.avail-row__caption')).toHaveTextContent('€4,000 is not to be touched: cushion'))
  })
  it('a new bank account starts as available at once, another kind as not available', async () => {
    await draw()
    open('Pension')
    expect(within(row('Pension')).queryByRole('textbox')).toBeNull()
    open('Savings')
    expect(field('Savings', 'Cushion (EUR)')).toHaveValue('')
    fireEvent.click(within(row('Savings')).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(writes).toEqual([{ method: 'PUT', body: of(savings) }]))
  })
  it('a second click right after a save does not confirm the account that opened by itself', async () => {
    await draw()
    open('Savings')
    fireEvent.click(within(row('Savings')).getByRole('button', { name: 'Save' }))
    const next = await within(row('Pension')).findByRole('button', { name: 'Save' })
    await waitFor(() => expect(next).toBeEnabled())
    fireEvent.click(next)
    await act(async () => {})
    expect(writes).toHaveLength(1)
    await act(async () => { await new Promise(done => setTimeout(done, 650)) })
    fireEvent.click(next)
    await waitFor(() => expect(writes).toHaveLength(2))
  })
  it('an untouched editor follows another device\'s save; typed input stays', async () => {
    stored = confirmed()
    const { client } = await draw()
    fireEvent.click(within(row('Checking')).getByRole('button', { name: 'Change Checking' }))
    expect(field('Checking', 'Commitments (USD)')).toHaveValue('2,000')
    stored = [...stored.filter(a => a.name !== 'Checking'), of(checking, { commitments: 2500 })]
    await act(async () => { await client.invalidateQueries({ queryKey: ['admin', 'availability'] }) })
    await waitFor(() => expect(field('Checking', 'Commitments (USD)')).toHaveValue('2,500'))
    fireEvent.change(field('Checking', 'Cushion (USD)'), { target: { value: '100' } })
    stored = [...stored.filter(a => a.name !== 'Checking'), of(checking, { commitments: 3000 })]
    await act(async () => { await client.invalidateQueries({ queryKey: ['admin', 'availability'] }) })
    await waitFor(() => expect(row('Checking').querySelector('.avail-row__caption')).toHaveTextContent('$3,000 is not to be touched'))
    expect(field('Checking', 'Cushion (USD)')).toHaveValue('100')
    expect(field('Checking', 'Commitments (USD)')).toHaveValue('2,500')
  })
  it('cancel closes; viewers and privacy mode get no actions or editors', async () => {
    const view = await draw()
    open('Savings')
    fireEvent.click(within(row('Savings')).getByRole('button', { name: 'Cancel' }))
    await waitFor(() => expect(within(row('Savings')).queryByRole('form')).toBeNull())
    view.unmount()
    state.canEdit = false
    const viewer = await draw()
    expect(within(row('Savings')).queryByRole('button')).toBeNull()
    viewer.unmount()
    state.canEdit = true
    await draw(undefined, { hidden: true })
    expect(screen.queryByRole('button', { name: /^Confirm|^Change|^Set part/ })).toBeNull()
    expect(screen.queryByRole('textbox')).toBeNull()
  })
})

describe('an answer of half a year ago', () => {
  const question = () => screen.queryByText(/Is it still so/)
  const old = (a: AccountValue, over: Partial<AvailabilityAssessment> = {}) => of(a, { month: '2030-12', balance: 1, ...over })
  beforeEach(() => { stored = [old(checking, { balance: 9000, commitments: 2000 }), old(pension, { available: false })] })

  it('is asked about one account at a time, without hiding a figure; "Yes" says it again for this month', async () => {
    await draw()
    expect(figure()).toHaveTextContent('$13,500')
    expect(question()).toHaveTextContent('You answered in December 2030 that $2,000 on Checking is not to be touched. Is it still so?')
    expect(row('Checking').querySelector('.avail-row__caption')).toHaveTextContent(/answered in December 2030$/)
    fireEvent.click(screen.getByRole('button', { name: 'Yes, still so' }))
    await waitFor(() => expect(writes).toEqual([{ method: 'PUT', body: of(checking, { commitments: 2000 }) }]))
    await waitFor(() => expect(question()).toHaveTextContent('You answered in December 2030 that the money on Pension cannot be taken at once. Is it still so?'))
    // a double click on the first question does not answer the second
    fireEvent.click(screen.getByRole('button', { name: 'Yes, still so' }))
    await act(async () => {})
    expect(writes).toHaveLength(1)
  })
  it('"Change the answer" opens the account', async () => {
    stored = [old(pension)]
    await draw()
    expect(question()).toHaveTextContent('the money on Pension can be taken at once')
    fireEvent.click(screen.getByRole('button', { name: 'Change the answer' }))
    expect(within(row('Pension')).getByRole('form')).toBeInTheDocument()
    expect(question()).toBeNull()
  })
  it('a failed "Yes" says why and keeps the question', async () => {
    await draw()
    failPut = 'Balance changed on another device'
    fireEvent.click(screen.getByRole('button', { name: 'Yes, still so' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Balance changed on another device')
    expect(question()).toBeInTheDocument()
  })
  it('waits while another account needs its first answer; viewers and privacy mode are not asked', async () => {
    const view = await draw(snap([checking, pension, { ...pension, name: 'Shares' }]))
    expect(question()).toBeNull()
    view.unmount()
    state.canEdit = false
    const viewer = await draw()
    expect(question()).toBeNull()
    viewer.unmount()
    state.canEdit = true
    await draw(undefined, { hidden: true })
    expect(question()).toBeNull()
  })
})

it('withholds household totals when capital coverage is incomplete', async () => {
  const snapshot = snap()
  snapshot.capitalCoverage![0].capitalKnown = false
  await draw(snapshot)
  expect(figure()).toHaveTextContent('—')
  expect(hero()).not.toHaveTextContent('$8,000')
})
