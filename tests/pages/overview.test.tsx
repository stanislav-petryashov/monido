import { createElement } from 'react'
import { fireEvent, screen, within } from '@testing-library/react'
import { resetAuth, setAuth } from '../../src/lib/authState'
import { Overview } from '../../src/pages/Overview'
import { CORE_ROUTES } from '../../src/routes'
import { extraForAll } from '../../src/domain/goals'
import type { FinanceSnapshot, GoalItem } from '../../src/domain/types'
import { emptySnapshot, makeSnapshot } from '../helpers/snapshot'
import { HIST, LONG_HIST, withHistory } from '../helpers/history'
import { pageText as text, renderWithSnapshot as renderPage, stubPrivacyOn, stubSnapshotFetch } from '../helpers/render'

vi.mock('../../src/components/charts/echarts', () => import('../helpers/echartsStub'))
vi.mock('echarts-for-react/lib/core', () => import('../helpers/echartsStub'))

const TODAY = new Date('2026-11-07T12:00:00Z')
/** The demo-shaped history with October 2026 open */
const demo = (over: Partial<FinanceSnapshot> = {}) => ({ ...withHistory(HIST, ['2026-10']), ...over })
const goalItem = (id: string, name: string, target: number, current: number, target_date: string): GoalItem =>
  ({ id, name, target, current, target_date, emoji: null, currency: 'USD', targetBase: target, currentBase: current })
/** The demo snapshot with a goal, so that the goals card has something to draw */
function withGoals(over: Partial<FinanceSnapshot> = {}, items = [goalItem('roof', 'New roof', 10000, 2500, '2033-05-31')]): FinanceSnapshot {
  const base = demo()
  return { ...base, goals: { ...base.goals, items }, ...over }
}
const follows = (a: Element, b: Element) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)

beforeEach(() => {
  stubSnapshotFetch()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(TODAY)
})
afterEach(() => { vi.useRealTimers(); localStorage.clear(); resetAuth() })

describe('Overview in privacy mode', () => {
  const hide = stubPrivacyOn

  // no amounts and the mask on every dashboard page: dashboardPages.test.tsx
  it('does not expose warning amounts in privacy mode', () => {
    hide()
    const { container } = renderPage(<Overview />, demo({ warnings: [{ code: 'lines_exceed_total', params: { flow: 'expense', lines: 987654, total: 123456 } }] }))
    expect(container.textContent?.replace(/[^0-9]/g, '')).not.toContain('987654')
    expect(container.textContent?.replace(/[^0-9]/g, '')).not.toContain('123456')
  })

  it('hides what was put aside and the savings', () => {
    hide()
    const { container } = renderPage(<Overview />, demo())
    expect(container.querySelector('.overview-capital__facts')).not.toHaveTextContent(/\d{3}/)
  })

  it('keeps goal percentages legible while masking the amount saved', () => {
    hide()
    renderPage(<Overview />, withGoals())
    expect(screen.getByRole('img', { name: 'New roof: 25%' })).toBeInTheDocument()
    expect(screen.getByText('••• of •••, by May 2033')).toBeInTheDocument()
  })
})

describe('Overview setup notices', () => {
  const rights = (canRun: boolean) => ({ name: 'Noa', rights: { edit: true, manage: canRun } })
  const TEXT = {
    setupPending: /The family's setup has not been finished yet/,
    setupSkipped: 'Finish setting up the app',
  }

  it.each([
    ['pending', false, 'setupPending'],
    ['skipped', false, 'setupPending'],
    ['skipped', true, 'setupSkipped'],
    ['done', true, null],
    ['pending', true, null],
  ] as const)('setup %s, may run it %s: notice %s', (setup, canRun, notice) => {
    setAuth({ mode: 'password', authenticated: true, me: rights(canRun), setup })
    renderPage(<Overview />, demo())
    for (const [key, matcher] of Object.entries(TEXT)) {
      if (key === notice) expect(screen.getByText(matcher)).toBeInTheDocument()
      else expect(screen.queryByText(matcher)).toBeNull()
    }
    if (notice === 'setupSkipped') expect(screen.getByRole('link', { name: 'Open the setup' })).toHaveAttribute('href', '/setup')
    else expect(screen.queryByRole('link', { name: 'Open the setup' })).toBeNull()
  })
})

describe('Overview', () => {
  it('shares owner and period with the ledger; goals and health, which are of the family, leave the page of one person', () => {
    const base = withGoals()
    const accounts = base.capital!.accounts
    const snapshot = { ...base, balanceHistory: ['2026-08', '2026-09'].map(month => ({ month, accounts, realEstate: [], loans: [] })) }
    renderPage(<Overview />, snapshot)
    const owner = snapshot.members[0]
    const filter = screen.getByRole('group', { name: 'Whose accounts' })
    // the apartment has no owner: it is in the family's figures, with no button of its own
    expect(within(filter).queryByRole('button', { name: 'No member' })).toBeNull()
    fireEvent.click(within(filter).getByRole('button', { name: new RegExp(owner) }))
    expect(screen.getByText('Personal net worth')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Family goals' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Financial health' })).toBeNull()
    const list = document.querySelector<HTMLElement>('.capital .row-list')!
    // the owner is chosen in the filter above: the rows do not repeat the name
    expect(within(list).queryByText(owner)).toBeNull()
    const trend = () => within(list).getAllByRole('img')[0]!.getAttribute('aria-label')
    const year = trend()
    fireEvent.click(screen.getByRole('button', { name: '3 months' }))
    expect(trend()).toBe(year) // the history has two months: both windows show them
  })

  it('the goals card leads to all the goals once it does not show them all', () => {
    const items = ['a', 'b', 'c', 'd'].map(id => goalItem(id, `Goal ${id}`, 10000, 2500, '2033-05-31'))
    const { unmount } = renderPage(<Overview />, withGoals({}, items))
    expect(screen.getByRole('link', { name: 'All goals (4)' })).toHaveAttribute('href', '/goals')
    unmount()
    renderPage(<Overview />, withGoals({}, items.slice(0, 3)))
    expect(screen.queryByRole('link', { name: /^All goals/ })).toBeNull()
  })

  it('says how much net worth grew over the months it knows', () => {
    const point = (date: string, netWorth: number) => ({ date, netWorth, assets: netWorth, liabilities: 0 })
    const caption = (history: ReturnType<typeof point>[]) => {
      const { container, unmount } = renderPage(<Overview />, makeSnapshot({ history }))
      const line = container.querySelector('.overview-capital__chart .note')?.textContent
      unmount()
      return line
    }
    expect(caption([point('2030-06-30', 100_000), point('2031-06-30', 120_000)])).toBe('over the year +$20K (+20%)')
    // the button says a year, the history has two months
    expect(caption([point('2031-04-30', 100_000), point('2031-06-30', 90_000)])).toBe('over 2 months −$10K (−10%)')
    // no percentage of a net worth below zero
    expect(caption([point('2031-05-31', -10_000), point('2031-06-30', 5_000)])).toBe('over 1 month +$15K')
  })

  it('offers the history import while the history is short, to someone who may edit, never in the demo', async () => {
    setAuth({ mode: 'password', authenticated: true, me: { name: 'Noa', rights: { edit: true, manage: false } } })
    renderPage(<Overview />, emptySnapshot())
    expect(await screen.findByRole('link', { name: 'Import them' })).toHaveAttribute('href', '/settings/data')
  })

  describe('with one closed month', () => {
    const one = (openMonths: string[] = []) => { const s = makeSnapshot(); return makeSnapshot({ history: s.history.slice(-1), asOf: { ...s.asOf, openMonths } }) }
    const edit = (mode: 'password' | 'demo' = 'password', right = true) => setAuth({ mode, authenticated: true, me: { name: 'Noa', rights: { edit: right, manage: false } } })

    it('says when the chart appears and offers the import, without periods to choose', () => {
      edit()
      renderPage(<Overview />, one())
      expect(screen.getByText('The chart appears after July')).toBeInTheDocument()
      expect(screen.getByText('A line needs two closed months. July can be closed from August 1.')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Import your history' })).toHaveAttribute('href', '/settings/data')
      expect(screen.queryByRole('group', { name: 'Chart period' })).toBeNull()
      expect(screen.queryByRole('button', { name: '3 months' })).toBeNull()
      expect(document.querySelector('.capital-row__trend')).toBeNull()
    })

    it('says that the next month can be closed once it is over', () => {
      edit()
      renderPage(<Overview />, one(['2031-07']))
      expect(screen.getByText('A line needs two closed months. July can be closed now.')).toBeInTheDocument()
    })

    it.each([['password', false], ['demo', true]] as const)('offers no import in %s with the right to edit %s', (mode, right) => {
      edit(mode, right)
      renderPage(<Overview />, one())
      expect(screen.getByText('The chart appears after July')).toBeInTheDocument()
      expect(screen.queryByRole('link', { name: 'Import your history' })).toBeNull()
    })
  })

  it('no history import hint on a long history or in the demo', () => {
    setAuth({ mode: 'password', authenticated: true, me: { name: 'Noa', rights: { edit: true, manage: false } } })
    const { unmount } = renderPage(<Overview />, makeSnapshot({ history: LONG_HIST }))
    expect(screen.queryByRole('link', { name: 'Import your history' })).toBeNull()
    unmount()
    setAuth({ mode: 'demo', authenticated: true, me: { name: 'demo', rights: { edit: true, manage: true } } })
    renderPage(<Overview />, emptySnapshot())
    expect(screen.queryByRole('link', { name: /^Import/ })).toBeNull()
  })

  describe('the first accounts offer on an empty history', () => {
    const editor = (edit: boolean) => setAuth({ mode: 'password', authenticated: true, me: { name: 'Noa', rights: { edit, manage: false } }, setup: 'done' })
    const title = () => screen.queryByRole('heading', { name: 'Add your accounts to see your net worth' })
    const sentence = () => screen.queryByText('Enter account balances in Close month')

    it('offers Close month to a person who can edit', () => {
      editor(true)
      renderPage(<Overview />, emptySnapshot())
      expect(title()).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Add accounts' })).toHaveAttribute('href', '/close')
      expect(screen.queryByRole('heading', { name: 'Financial health' })).toBeNull()
      expect(sentence()).toBeNull()
    })

    it('no edit right: the sentence only', () => {
      editor(false)
      renderPage(<Overview />, emptySnapshot())
      expect(title()).toBeNull()
      expect(sentence()).toBeInTheDocument()
    })

    it('with history: no offer', () => {
      editor(true)
      renderPage(<Overview />, demo())
      expect(title()).toBeNull()
    })

    it('a skipped setup the person cannot run does not take the offer away', () => {
      setAuth({ mode: 'password', authenticated: true, me: { name: 'Noa', rights: { edit: true, manage: false } }, setup: 'skipped' })
      renderPage(<Overview />, emptySnapshot())
      expect(title()).toBeInTheDocument()
    })

    it('a skipped setup comes first: its notice, not the offer', () => {
      setAuth({ mode: 'password', authenticated: true, me: { name: 'Noa', rights: { edit: true, manage: true } }, setup: 'skipped' })
      renderPage(<Overview />, emptySnapshot())
      expect(title()).toBeNull()
      expect(screen.getByRole('link', { name: 'Open the setup' })).toBeInTheDocument()
    })
  })

  it('explains what to do on an empty database', () => {
    setAuth({ mode: 'password', authenticated: true, me: { name: 'Noa', rights: { edit: false, manage: false } } })
    const { container } = renderPage(<Overview />, emptySnapshot())
    expect(screen.getByText('Enter account balances in Close month')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(container.querySelector('.comb')).toBeNull()
    expect(container.querySelector('.nw')).toBeNull()
    expect(text(container)).not.toMatch(/NaN|Infinity|undefined/)
  })

})

describe('the primary action of the title row', () => {
  const Primary = CORE_ROUTES.find(r => r.path === '/')!.primary!

  it('is "Close October 2026" while a month is open', () => {
    renderPage(createElement(Primary), demo())
    const link = screen.getByRole('link', { name: 'Close October 2026' })
    expect(link).toHaveAttribute('href', '/close')
    expect(link).toHaveClass('btn--primary')
  })

  it('is nothing before the first account: the page offers to add accounts', () => {
    const empty = emptySnapshot()
    const { container } = renderPage(createElement(Primary), { ...empty, asOf: { ...empty.asOf, openMonths: ['2031-06'] } })
    expect(container).toBeEmptyDOMElement()
  })

  it('is nothing while every month is closed', () => {
    const { container } = renderPage(createElement(Primary), withHistory(HIST))
    expect(container).toBeEmptyDOMElement()
  })
})

describe('Goals card', () => {
  it('draws a ring per goal with its progress, the saved and target amounts', () => {
    renderPage(<Overview />, withGoals({}, [goalItem('roof', 'New roof', 10000, 2500, '2033-05-31'), goalItem('trip', 'Sea trip', 4000, 3000, '2032-01-31')]))
    expect(screen.getByRole('img', { name: 'New roof: 25%' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Sea trip: 75%' })).toBeInTheDocument()
    expect(screen.getByText('$2,500 of $10,000, by May 2033')).toBeInTheDocument()
  })

  it('says how much a month the late goals lack, as the Goals page does, and nothing while every goal is on time', () => {
    const base = demo()
    const goal = goalItem('roof', 'New roof', 10000, 2500, '2033-05-31')
    const saving = (monthlySavingsBase: number | null) => withGoals({ goals: { ...base.goals, items: [goal], plan: { ...base.goals.plan, monthlySavingsBase } } })
    const extra = extraForAll(saving(10), 10)!
    expect(extra).toBeGreaterThan(0)
    const { unmount } = renderPage(<Overview />, saving(10))
    expect(screen.getByText(`To make it in time you need $${extra} more a month.`)).toBeInTheDocument()
    unmount()
    const enough = renderPage(<Overview />, saving(5000))
    expect(screen.queryByText(/more a month/)).toBeNull()
    enough.unmount()
    renderPage(<Overview />, saving(null))
    expect(screen.queryByText(/more a month/)).toBeNull()
  })

  it('shows at most three goals and no chip while the savings cover the goals', () => {
    const base = demo()
    const items = ['a', 'b', 'c', 'd'].map(id => goalItem(id, `Goal ${id}`, 1000, 500, '2033-05-31'))
    renderPage(<Overview />, withGoals({ goals: { ...base.goals, items, plan: { ...base.goals.plan, monthlySavingsBase: 5000 } } }, items))
    expect(screen.getAllByRole('img', { name: /^Goal [a-d]: 50%$/ })).toHaveLength(3)
    expect(screen.queryByText(/more a month/)).toBeNull()
  })
})

describe('what was put aside and the savings', () => {
  const facts = () => [...document.querySelectorAll('.overview-capital__facts > div')].map(d => d.textContent)
  const row = (month: string, member: string, income: number, expense: number) =>
    ({ month, bank: 'Bank', member, currency: 'USD', active: income, passive: 0, expense, activeBase: income, passiveBase: 0, expenseBase: expense })
  const withRows = (rows: ReturnType<typeof row>[]) => {
    const base = demo()
    return { ...base, asOf: { ...base.asOf, closedMonth: '2026-09' }, cashflow: { ...base.cashflow, rows } }
  }

  it('income minus expenses of the closed month and of the year to it, for the family and one person', () => {
    const [first, second] = demo().members
    renderPage(<Overview />, withRows([row('2026-08', first!, 1000, 300), row('2026-09', first!, 1000, 400), row('2026-09', second!, 500, 900)]))
    expect(facts()[0]).toBe('Put aside in September$200+$900 over 12 months')
    expect(facts()[1]).toMatch(/^Savings\$[\d,]+accounts, cash and investments$/)
    fireEvent.click(screen.getByRole('button', { name: new RegExp(second!) }))
    expect(facts()[0]).toBe('Spent above income in September$400')
  })

  it('a person with nothing recorded in the closed month has no figure for it, not a zero', () => {
    const [first, second] = demo().members
    renderPage(<Overview />, withRows([row('2026-08', first!, 1000, 300), row('2026-09', second!, 500, 100)]))
    fireEvent.click(screen.getByRole('button', { name: new RegExp(first!) }))
    expect(facts()[0]).toBe('Put aside in September—+$700 over 12 months')
  })

  it('without recorded flows only the savings are shown', () => {
    renderPage(<Overview />, withRows([]))
    expect(facts()).toHaveLength(1)
  })
})

describe('Stability card', () => {
  it('answers three questions, each with its zone, and leads to every metric', () => {
    renderPage(<Overview />, demo())
    for (const name of ['Is there a reserve?', 'Do debts weigh on you?', 'Is the money growing?']) expect(screen.getByRole('heading', { name }).closest('section')!.querySelector('.row-list__value')).toHaveTextContent(/\d.*(Excellent|Good|Needs work|Critical)$/)
    expect(screen.getByRole('link', { name: 'All metrics' })).toHaveAttribute('href', expect.stringContaining('/health'))
  })

  it('says there is no data when nothing is computed', () => {
    renderPage(<Overview />, demo({ health: null }))
    expect(screen.getByText('Not enough data for an assessment')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Is there a reserve?' })).toBeNull()
  })
})

describe('the requested month', () => {
  afterEach(() => window.history.replaceState({}, '', '/'))

  it('labels the requested month separately instead of passing off latest totals as its results', async () => {
    window.history.replaceState({}, '', '/?month=2020-01')
    renderPage(<Overview />, demo())
    expect(await screen.findByRole('heading', { name: 'Results for January 2020' })).toBeInTheDocument()
    expect(screen.getByText('No saved totals for this month are available in this view.')).toBeInTheDocument()
  })

  it('shows only requested-month historical evidence above the latest dashboard', async () => {
    window.history.replaceState({}, '', '/?month=2030-06')
    const base = makeSnapshot()
    const snapshot = makeSnapshot({ cashflow: { ...base.cashflow, rows: [
      { month: '2030-06', bank: 'Bank', member: '', currency: 'USD', active: 100, passive: 20, expense: 50, activeBase: 100, passiveBase: 20, expenseBase: 50 },
      { month: '2031-06', bank: 'Bank', member: '', currency: 'USD', active: 900, passive: 0, expense: 300, activeBase: 900, passiveBase: 0, expenseBase: 300 },
    ] } })
    renderPage(<Overview />, snapshot)
    const heading = await screen.findByRole('heading', { name: 'Results for June 2030' })
    expect(heading.parentElement).toHaveTextContent('Net worth: $127,500')
    expect(heading.parentElement).toHaveTextContent('Income: $120. Expenses: $50. Left after expenses: $70')
    expect(heading.parentElement).not.toHaveTextContent('$900')
    expect(follows(heading, screen.getByRole('heading', { name: 'What net worth is made of' }))).toBe(true)
  })

  it('names an overspent month as such in its results', async () => {
    window.history.replaceState({}, '', '/?month=2030-06')
    const base = makeSnapshot()
    renderPage(<Overview />, makeSnapshot({ cashflow: { ...base.cashflow, rows: [
      { month: '2030-06', bank: 'Bank', member: '', currency: 'USD', active: 50, passive: 0, expense: 120, activeBase: 50, passiveBase: 0, expenseBase: 120 },
    ] } }))
    const heading = await screen.findByRole('heading', { name: 'Results for June 2030' })
    expect(heading.parentElement).toHaveTextContent('Income: $50. Expenses: $120. Overspent: $70')
  })
})

describe('the latest milestone for the partner', () => {
  afterEach(() => window.history.replaceState({}, '', '/'))
  const withMilestone = (over: Partial<FinanceSnapshot['milestones'] extends (infer M)[] | undefined ? M : never> = {}) => {
    const s = demo()
    const month = s.asOf.capitalDate!.slice(0, 7)
    return { month, snapshot: { ...s, milestones: [{ month, kind: 'loanPaidOff' as const, params: { name: 'Car loan' }, headline: true, celebrated: true, announced: true, ...over }] } }
  }

  it('shows the shown month\'s headline milestone in the net-worth block', async () => {
    renderPage(<Overview />, withMilestone().snapshot)
    expect(await screen.findByText('Car loan paid off.')).toBeInTheDocument()
    expect(screen.getAllByText('Car loan paid off.')).toHaveLength(1)
  })

  it('is hidden while the close card of that month is shown', async () => {
    const { month, snapshot } = withMilestone()
    window.history.replaceState({}, '', `/?month=${month}`)
    renderPage(<Overview />, snapshot)
    await screen.findByRole('heading', { name: /^Results for / })
    expect(screen.queryAllByText('Car loan paid off.').length).toBeLessThanOrEqual(1)
  })

  it('says nothing for a month closed by an import', async () => {
    renderPage(<Overview />, withMilestone({ celebrated: false, announced: false }).snapshot)
    await screen.findByRole('heading', { name: 'What net worth is made of' })
    expect(screen.queryByText('Car loan paid off.')).toBeNull()
  })

  it('masks the amount in privacy mode', async () => {
    stubPrivacyOn()
    renderPage(<Overview />, withMilestone({ kind: 'netWorthMark', level: 600_000, params: { amount: 600_000 }, currency: 'USD' }).snapshot)
    expect(await screen.findByText('Net worth passed ••• for the first time.')).toBeInTheDocument()
  })
})
