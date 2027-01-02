// The three paces of a goal (the chart, its rows, the steps) and the queue. The demo family on 12.11.2026 (tests/helpers/goals.ts).
import { fireEvent, screen, within } from '@testing-library/react'
import { Goals } from '../../../src/pages/Goals'
import { DEMO_GOALS, goalsSnapshot, GOALS_TODAY } from '../../helpers/goals'
import { renderWithSnapshot, stubPrivacyOn, stubSnapshotFetch } from '../../helpers/render'

beforeEach(() => {
  stubSnapshotFetch()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(GOALS_TODAY)
  window.history.replaceState(null, '', '/goals')
})
afterEach(() => {
  vi.useRealTimers()
  window.history.replaceState(null, '', '/')
})

const card = (title: string) => screen.getByRole('heading', { name: title }).closest('section')!
const paces = () => card('If you save more or less')
const rows = (section: HTMLElement) => [...section.querySelectorAll('.row-list__row')].map(r => r.textContent)
const steps = () => within(paces()).getAllByRole('button').map(b => [b.textContent, b.getAttribute('aria-pressed')])
const open = (goal: string) => window.history.replaceState(null, '', `/goals?goal=${goal}`)

describe('a goal at three paces', () => {
  it('a late goal opens on the step that makes its deadline: green, and only there', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(steps()).toEqual([['In time', 'true'], ['$500', 'false'], ['$1,000', 'false'], ['Other', 'false']])
    expect(rows(paces())).toEqual([
      'Faster$680 more a monthDecember 2027on time',
      'As nowcontributions as plannedMay 20285 mo after the deadline',
      'Slower$680 less a monthJanuary 20291 year 1 mo after the deadline',
    ])
    const svg = paces().querySelector('svg')!
    expect(svg.querySelectorAll('path')).toHaveLength(3)
    expect(svg.querySelector('path.gl-pace--met')).not.toBeNull()
    for (const month of ['Dec', 'May', 'Jan']) expect(svg).toHaveTextContent(month)
    fireEvent.click(within(paces()).getByRole('button', { name: '$500' }))
    expect(rows(paces())[0]).toBe('Faster$500 more a monthJanuary 20281 mo after the deadline')
    expect(paces().querySelector('.gl-pace--met, .gl-ok')).toBeNull()
  })

  it('a goal on time: three round steps, the middle one chosen, each result measured from the deadline', () => {
    open('vacation')
    renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(steps()).toEqual([['$100', 'false'], ['$250', 'true'], ['$500', 'false'], ['Other', 'false']])
    expect(rows(paces())).toEqual([
      'Faster$250 more a monthApril 20271 mo before the deadline', 'As now$933 a monthMay 2027on time', 'Slower$683 a monthAugust 20273 mo after the deadline',
    ])
    expect(paces()).toHaveTextContent(/Only the contribution to this goal changes\.$/)
    expect(paces()).not.toHaveTextContent('Growth of')
  })

  it('an own amount; until it is typed the step it opened on stays', () => {
    open('vacation')
    renderWithSnapshot(<Goals />, goalsSnapshot())
    fireEvent.click(within(paces()).getByRole('button', { name: 'Other' }))
    expect(rows(paces())[0]).toContain('$250 more a month')
    fireEvent.change(within(paces()).getByLabelText('Amount a month'), { target: { value: '5000' } })
    // more than the goal gets: the slower pace puts nothing in and never gets there, its line runs flat with no dot
    expect(rows(paces())).toEqual(['Faster$5,000 more a monthDecember 20265 mo before the deadline', 'As now$933 a monthMay 2027on time', 'Slowernothing put innot reached'])
    expect(paces().querySelectorAll('circle')).toHaveLength(2)
    expect(paces().querySelector('path.gl-pace--slow')).not.toBeNull()
  })

  it('nothing goes in now or later: never reached at this pace, no slower one, and the step that makes it', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot({ goals: DEMO_GOALS.slice(0, 1), saving: 0 }))
    expect(rows(paces())).toEqual(['Faster$940 more a monthMay 2027on time', 'As nownothing put innot reached'])
  })

  it('a deadline that has passed cannot be made: no such step, every result is late', () => {
    renderWithSnapshot(<Goals />, goalsSnapshot({ goals: [{ ...DEMO_GOALS[0], target_date: '2026-06-30' }] }))
    expect(steps()[0][0]).not.toBe('In time')
    expect(paces().querySelector('.gl-ok, .gl-pace--met, .gl-chart__deadline')).toBeNull()
  })

  it('independence grows at the family\'s return, and says it is an assumption', () => {
    open('fire')
    renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(rows(paces())[0]).toMatch(/^Faster\$2,700 more a monthNovember 2040/)
    expect(rows(paces())[1]).toBe('As nowcontributions as plannedMay 20465 years 5 mo after the deadline')
    expect(rows(paces())[2]).toMatch(/^Slowernothing put in[A-Z]/)
    expect(paces()).toHaveTextContent('Growth of 8% a year is an assumption.')
  })

  it('privacy masks every amount, the steps too; the months stay', () => {
    stubPrivacyOn()
    renderWithSnapshot(<Goals />, goalsSnapshot())
    expect(paces()).not.toHaveTextContent(/\$\d/)
    expect(steps().map(s => s[0])).toEqual(['In time', 'Other'])
    expect(paces()).toHaveTextContent('May 2028')
  })
})

it('the queue: the nearest deadline first, what each gets and from when, green nowhere', () => {
  renderWithSnapshot(<Goals />, goalsSnapshot())
  expect(rows(card('The goals’ queue'))).toEqual([
    '1Trip to Japan$933 a monthon time: May 2027',
    '2Emergency fund (6 months)$1,207, $2,141 from June 2027late: May 2028',
    '3Financial independence by 55$2,141 from June 2028late: May 2046',
  ])
})
