// The Goals page's frame: the finding, the list with its head, the chosen goal's facts, independence, tracking
// off, no goals, viewers, privacy and the phone's two screens. The demo family on 12.11.2026 (tests/helpers/goals.ts).
import { act, fireEvent, screen, within } from '@testing-library/react'
import { Goals } from '../../../src/pages/Goals'
import { GoalsFinding } from '../../../src/pages/goals/TitleParts'
import { resetAuth, setAuth } from '../../../src/lib/authState'
import { DEMO_GOALS, goalsSnapshot, GOALS_TODAY } from '../../helpers/goals'
import { pageText, renderWithSnapshot, stubPrivacyOn, stubSnapshotFetch } from '../../helpers/render'

vi.mock('../../../src/components/charts/echarts', () => import('../../helpers/echartsStub'))
vi.mock('echarts-for-react/lib/core', () => import('../../helpers/echartsStub'))

beforeEach(() => {
  stubSnapshotFetch()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(GOALS_TODAY)
  window.history.replaceState(null, '', '/goals')
})
afterEach(() => {
  vi.useRealTimers()
  act(() => resetAuth())
  window.history.replaceState(null, '', '/')
})

const head = () => document.querySelector<HTMLElement>('.gl-head')!
const list = () => document.querySelector<HTMLElement>('.gl-list')!
const facts = () => [...head().querySelectorAll('.gl-facts li')].map(k => k.textContent)

describe('the finding and the list', () => {
  it('has no line under the title while the plan has its forecast', () => {
    const { container } = renderWithSnapshot(<GoalsFinding />, goalsSnapshot())
    expect(container).toBeEmptyDOMElement()
  })

  it('with nothing saved the only goal is not told that other goals take the savings', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot({ goals: [DEMO_GOALS[0]], saving: 0 }))
    expect(head()).toHaveTextContent('nothing: there is nothing to put aside')
    expect(head()).not.toHaveTextContent('other goals')
  })

  it('a single goal without a rate is not called late, and its head keeps the share saved', () => {
    const only = goalsSnapshot({ goals: [{ ...DEMO_GOALS[0], currency: 'EUR', target: 1000, current: 250 }] })
    const snapshot = { ...only, goals: { ...only.goals, plan: { ...only.goals.plan, allocations: [] } } }
    renderWithSnapshot(<Goals />, snapshot)
    expect(head()).toHaveTextContent("A goal in EUR needs the currency's rate: without it the goal is not in the plan.")
    expect(head()).toHaveTextContent('25%')
  })

  it('a single goal has no queue and no finding above it', () => {
    const snapshot = goalsSnapshot({ goals: [{ ...DEMO_GOALS[0], target: 40000, current: 0 }] })
    const { container, unmount } = renderWithSnapshot(<GoalsFinding />, snapshot)
    expect(container).toBeEmptyDOMElement()
    unmount()
    renderWithSnapshot(<Goals />, snapshot)
    expect(screen.queryByRole('heading', { name: 'The goals’ queue' })).toBeNull()
    expect(facts()[1]).toMatch(/after the deadline/)
    expect(document.body).not.toHaveTextContent('Growth of 8%')
  })

  it('one month of history is named, not averaged', () => {
    const s = goalsSnapshot()
    renderWithSnapshot(<Goals />, { ...s, cashflow: { ...s.cashflow, rows: s.cashflow.rows.filter(r => r.month === '2026-09') } })
    expect(list()).toHaveTextContent('$2,141for September 2026.')
  })

  it('a saving that is not the plain average says why: the loans count as they are paid now', () => {
    const s = goalsSnapshot()
    const note = 'Loans are counted at today’s payments.'
    const view = renderWithSnapshot(<Goals />, s)
    expect(list()).not.toHaveTextContent(note)
    view.unmount()
    renderWithSnapshot(<Goals />, { ...s, openLoans: [] })
    expect(list()).toHaveTextContent(`on average over 3 months. ${note}`)
  })

  it('heads the list with the saving and what every deadline still lacks, then a row per goal in the plan\'s order', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(list()).toHaveTextContent('You save a month$2,141on average over 3 months. To make every deadline, $2,700 more is needed')
    // the percent is in the row's name once, from the bar
    expect(within(list()).getByRole('button', { name: 'Emergency fund (6 months)Saved 50.8%late: May 2028' })).toBeInTheDocument()
    expect([...list().querySelectorAll('.gl-row__name')].map(n => n.textContent)).toEqual(['Trip to Japan', 'Emergency fund (6 months)', 'Financial independence by 55'])
    const states = [...list().querySelectorAll('.gl-row__st')]
    expect(states.map(n => n.textContent)).toEqual(['on time: May 2027', 'late: May 2028', 'late: May 2046'])
    expect(states.map(n => !!n.querySelector('.gl-late'))).toEqual([false, true, true])
  })

  it('enough for every deadline: what is left instead of what is missing', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot({ saving: 14000 }))
    expect(list()).toHaveTextContent('That covers every deadline, with $61 to spare')
    expect(list()).not.toHaveTextContent('more is needed')
  })

  it('a goal past its deadline: no saving makes every deadline, so none is named', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot({ goals: [{ ...DEMO_GOALS[0], id: 'late', target_date: '2026-06-30' }, ...DEMO_GOALS] }))
    expect(list()).not.toHaveTextContent('more is needed')
  })

  it('"what if we saved X a month" re-runs every goal on the page and goes back to the family\'s saving; nothing is sent', () => {
    const fetchMock = vi.mocked(fetch)
    const before = fetchMock.mock.calls.length
    renderWithSnapshot(<Goals />, goalsSnapshot())
    const field = within(list()).getByLabelText('A month for all goals')
    fireEvent.change(field, { target: { value: '20000' } })
    expect(list()).toHaveTextContent('If we saved a month$20,000A trial: you save the average of July–September 2026.')
    // with 20,000 a month the emergency fund makes its deadline too
    expect([...list().querySelectorAll('.gl-row__st')].map(n => n.textContent)[1]).toMatch(/^on time/)
    fireEvent.click(within(list()).getByRole('button', { name: 'Back to $2,141, what you save' }))
    expect(list()).toHaveTextContent('You save a month$2,141')
    expect([...list().querySelectorAll('.gl-row__st')].map(n => n.textContent)[1]).toMatch(/^late/)
    expect(fetchMock.mock.calls.slice(before).filter(([, init]) => init?.method && init.method !== 'GET')).toEqual([])
  })

  it('opens on the first goal off track: the emergency fund', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(within(list()).getByRole('button', { name: /^Emergency fund/ })).toHaveAttribute('aria-current', 'true')
    expect(head()).toHaveTextContent('Emergency fund (6 months)')
  })
})

describe('the chosen goal', () => {
  it('the share saved, what it holds by the deadline it misses, and the facts beside them', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(head()).toHaveTextContent('50.8%$32,000 of $63,000by the deadline 86.1%')
    expect(within(head()).getByRole('progressbar')).toHaveAttribute('aria-valuetext', '50.8%. It will hold $54,230 by the deadline, 86.1% of the goal.')
    expect(facts()).toEqual(['DeadlineDecember 2027', 'Forecast5 mo after the deadlineMay 2028', 'Going in now$2,141 from June 2027$1,207'])
    expect(head().querySelector('.note.gl-late')).toHaveTextContent('5 mo after the deadline')
  })

  it('an editor can move the deadline of a late goal to the forecast month', () => {
    setAuth({ mode: 'password', authenticated: true, me: null })
    renderWithSnapshot(<Goals />, goalsSnapshot(), { notify: true })
    fireEvent.click(screen.getByRole('button', { name: 'Move the deadline to May 2028' }))
    expect(screen.getByRole('heading', { name: 'Edit goal' })).toBeInTheDocument()
  })

  it('a goal on time: nothing about the deadline but that it makes it', () => {
    window.history.replaceState(null, '', '/goals?goal=vacation')
    renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(facts()).toEqual(['DeadlineMay 2027', 'Forecaston timeMay 2027', 'Going in nowa month$933'])
    expect(head()).not.toHaveTextContent('by the deadline')
  })

  it('independence: the forecast with its return, and when the contributions start', () => {
    window.history.replaceState(null, '', '/goals?goal=fire')
    renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(facts()).toEqual(['DeadlineDecember 2040', 'Forecast5 years 5 mo after the deadlineMay 2046', 'Going in now$2,141 from June 2028$0'])
    expect(head()).toHaveTextContent('by the deadline 59.5%')
    expect(within(head()).getByRole('progressbar')).toHaveAttribute('aria-valuetext', expect.stringContaining('It will hold $1,190,083 by the deadline'))
  })

  it('a reached goal: said once, with no contribution, no paces and no deadline to move', () => {
    window.history.replaceState(null, '', '/goals?goal=vacation')
    renderWithSnapshot(<Goals />, goalsSnapshot({ goals: DEMO_GOALS.map(g => (g.id === 'vacation' ? { ...g, current: g.target } : g)) }))
    expect(facts()).toEqual(['DeadlineMay 2027', 'Forecastreached'])
    expect(screen.queryByRole('heading', { name: 'If you save more or less' })).toBeNull()
  })

  it('nothing saved: the reason stands in place of the month', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot({ saving: 0 }))
    expect(facts()[1]).toBe('Forecastnot reached: nothing was saved in the last closed months—')
  })

  it('runs the plan on the snapshot\'s day, not the browser\'s: a new month on the clock moves nothing', () => {
    vi.setSystemTime(new Date('2026-12-02T09:00:00Z'))
    renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(facts()[2]).toBe('Going in now$2,141 from June 2027$1,207')
  })

  it('a row selects its goal', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot())
    fireEvent.click(within(list()).getByRole('button', { name: /^Trip to Japan/ }))
    expect(window.location.search).toBe('?goal=vacation')
    expect(head()).toHaveTextContent('Trip to Japan')
  })
})

describe('tracking off, no goals, viewers, privacy', () => {
  it('tracking off: the need, "no data", dashes and the notice; never a 0', () => {
    const { container } = renderWithSnapshot(<Goals />, goalsSnapshot({ track: false }))
    expect(container.querySelector('.gl-list')).toHaveTextContent('Needed a month$7,722to make the deadlines; how much you save: no data')
    expect([...container.querySelectorAll('.gl-row__st')].every(n => n.textContent === 'on time or not: no data')).toBe(true)
    // no goal is off track while it is unknown: the first one opens
    expect(facts()).toEqual(['DeadlineMay 2027', 'Needed a month$933'])
    expect(screen.queryByRole('heading', { name: 'If you save more or less' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'The goals’ queue' }).closest('section')).toHaveTextContent('Trip to Japanneeds $933 a month')
    expect(head()).toHaveTextContent('Income and expenses are not tracked')
    expect(screen.getByRole('link', { name: 'Settings → General' })).toHaveAttribute('href', '/settings/general')
    expect(pageText(container)).not.toMatch(/\$0(?!\d)/)
  })

  it('tracked but no month with income and expenses closed yet: says so, not that tracking is off', () => {
    const snapshot = { ...goalsSnapshot({ track: false }), trackFlows: true }
    renderWithSnapshot(<Goals />, snapshot)
    expect(head()).toHaveTextContent('No month with income and expenses is closed yet')
    expect(head()).not.toHaveTextContent('not tracked')
    expect(screen.queryByRole('link', { name: 'Settings → General' })).toBeNull()
  })

  it('no goals: what a goal is, and «Add goal»', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot({ goals: [] }))
    expect(screen.getByRole('heading', { name: 'Set your first goal' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add goal' })).toBeInTheDocument()
  })

  it('viewers see no primary, no menu and no way to move the deadline', () => {
    setAuth({ mode: 'telegram', authenticated: true, me: { name: 'Reader', rights: { edit: false, manage: false } } })
    renderWithSnapshot(<Goals />, goalsSnapshot(), { notify: true })
    expect(screen.queryByRole('button', { name: 'Update saved' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Goal actions' })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Move the deadline/ })).toBeNull()
    expect(screen.getAllByRole('note').filter(n => n.textContent === 'View only: editing is unavailable')).toHaveLength(1)
  })

  it('an editor gets «Update saved» and the menu', () => {
    setAuth({ mode: 'password', authenticated: true, me: null })
    renderWithSnapshot(<Goals />, goalsSnapshot(), { notify: true })
    expect(screen.getByRole('button', { name: 'Update saved' })).toHaveClass('btn--primary')
    expect(screen.getByRole('button', { name: 'Goal actions' })).toBeInTheDocument()
  })

  it('privacy masks every amount; percentages and months stay', () => {
    stubPrivacyOn()
    const { container } = renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(pageText(container)).not.toMatch(/\$\d/)
    expect(pageText(container)).toContain('•••')
    expect(pageText(container)).toContain('May 2028')
    expect(pageText(container)).toContain('50.8%')
  })
})

describe('the phone', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: /max-width: (900|640)px/.test(query), media: query, addEventListener: () => {}, removeEventListener: () => {} }))
  })

  it('shows the list first, then the goal on its own screen with «← Goals»', () => {
    const { container } = renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(container.querySelector('.gl-list')).not.toBeNull()
    expect(container.querySelector('.gl-head')).toBeNull()
    fireEvent.click(within(list()).getByRole('button', { name: /^Emergency fund/ }))
    expect(container.querySelector('.gl-list')).toBeNull()
    expect(head()).toHaveTextContent('Emergency fund (6 months)')
    fireEvent.click(screen.getByRole('button', { name: 'Goals' }))
    expect(container.querySelector('.gl-list')).not.toBeNull()
  })
})
