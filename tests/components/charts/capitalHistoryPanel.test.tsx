import { fireEvent, screen } from '@testing-library/react'
import { useState } from 'react'
import { CapitalHistoryPanel } from '../../../src/components/charts/CapitalHistoryPanel'
import { initialCapitalHistoryState, type CapitalHistoryState, type RealLine } from '../../../src/lib/capitalHistory'
import { PrivacyContext } from '../../../src/lib/privacy'
import type { HistoryPoint } from '../../../src/domain/types'
import { renderWithSnapshot, stubSnapshotFetch } from '../../helpers/render'

vi.mock('../../../src/components/charts/echarts', () => import('../../helpers/echartsStub'))
interface Captured { option: { series: { id: string; data: { value: number | null }[] }[] } }
let captured: Captured
vi.mock('echarts-for-react/lib/core', () => ({ default: (props: Captured) => { captured = props; return null } }))
const history: HistoryPoint[] = [
  { date: '2031-01-31', assets: 100, liabilities: 20, netWorth: 80 },
  { date: '2031-03-31', assets: 150, liabilities: 10, netWorth: 140 },
  { date: '2031-04-30', assets: 160, liabilities: 0, netWorth: 160 },
]
function Example({ data = history, initialState = initialCapitalHistoryState(), real }: { data?: HistoryPoint[]; initialState?: CapitalHistoryState; real?: RealLine }) {
  const [state, onChange] = useState(initialState)
  const [hidden, setHidden] = useState(false)
  return <PrivacyContext.Provider value={{ hidden, toggle: () => setHidden(v => !v) }}><button onClick={() => setHidden(v => !v)}>Privacy</button><CapitalHistoryPanel history={data} state={state} onChange={onChange} real={real} /></PrivacyContext.Provider>
}
beforeEach(stubSnapshotFetch)

it('the period stands over the chart; nothing repeats it, and no legend or units are left to choose', () => {
  renderWithSnapshot(<Example />)
  fireEvent.click(screen.getByRole('button', { name: '3 months' }))
  expect(screen.getByRole('button', { name: '3 months' })).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getAllByRole('button').map(b => b.textContent)).toEqual(['Privacy', '3 months', '6 months', '12 months', 'All'])
  expect(screen.getByRole('group', { name: 'Selected month' })).toHaveClass('sr-only')
  expect(screen.getAllByText(/January 2031/)).toHaveLength(1)
})

it('selects missing months with the keyboard without duplicate range controls', () => {
  renderWithSnapshot(<Example />)
  const graph = screen.getByRole('group', { name: 'Net worth history' })
  fireEvent.keyDown(graph, { key: 'ArrowLeft' })
  expect(screen.getByRole('group', { name: 'Selected month' })).toHaveTextContent('March 2031')
  fireEvent.keyDown(graph, { key: 'ArrowLeft' })
  expect(screen.getByRole('group', { name: 'Selected month' })).toHaveTextContent('No data for this month')
  expect(screen.queryByLabelText('Range start')).toBeNull()
  expect(screen.queryByLabelText('Range end')).toBeNull()
})

it('masks already selected money immediately', () => {
  const { container } = renderWithSnapshot(<Example />)
  expect(screen.getByRole('group', { name: 'Selected month' })).toHaveTextContent('$160')
  fireEvent.click(screen.getByRole('button', { name: 'Privacy' }))
  expect(container.textContent).not.toContain('$160')
  expect(screen.getByRole('group', { name: 'Selected month' })).toHaveTextContent('•••')
  expect(container.querySelector('.capital-chart__ends')).toHaveTextContent('net worth•••')
})

it.each([{ data: [] }, { data: [history[0]] }])('does not invent a large navigator for $data', ({ data }) => {
  renderWithSnapshot(<Example data={data} />)
  expect(screen.queryByLabelText('Range start')).toBeNull()
  expect(screen.queryByLabelText('Range end')).toBeNull()
  if (!data.length) expect(screen.getByText('No closed monthly balances yet.')).toBeInTheDocument()
})

it('explains invalid observations rather than silently printing a dash', () => {
  renderWithSnapshot(<Example data={[history[0], { ...history[2], netWorth: NaN }]} />)
  expect(screen.getByRole('group', { name: 'Selected month' })).toHaveTextContent('Value unavailable')
})

it('clears keyboard announcements across control changes, even when returning to the old period', () => {
  const { container } = renderWithSnapshot(<Example />)
  fireEvent.keyDown(screen.getByRole('group', { name: 'Net worth history' }), { key: 'ArrowLeft' })
  expect(container.querySelector('[aria-live]')).toHaveTextContent('March 2031')
  fireEvent.click(screen.getByRole('button', { name: '3 months' }))
  fireEvent.click(screen.getByRole('button', { name: '12 months' }))
  expect(container.querySelector('[aria-live]')).toBeEmptyDOMElement()
})

it.each([{ end: 1000.4, expected: '<0.1%' }, { end: 999.6, expected: '>−0.1%' }, { end: 1000, expected: '0%' }])('preserves small changes and CAGR without inventing zero: $end', ({ end, expected }) => {
  const { container } = renderWithSnapshot(<Example data={[
    { date: '2031-01-31', assets: 1000, liabilities: 0, netWorth: 1000 },
    { date: '2032-01-31', assets: end, liabilities: 0, netWorth: end },
  ]} />)
  fireEvent.click(screen.getByRole('button', { name: 'All' }))
  expect(container.querySelector('.capital-history__growth')).toHaveTextContent(expected)
})

it('in today\'s money the chart and the growth change together; the rate is said only then', () => {
  const year = [{ date: '2031-01-31', assets: 1000, liabilities: 0, netWorth: 1000 }, { date: '2032-01-31', assets: 1200, liabilities: 0, netWorth: 1200 }]
  const { container } = renderWithSnapshot(<Example data={year} real={{ ratePct: 10 }} />)
  const growth = container.querySelector('.capital-history__growth')!
  const button = screen.getByRole('switch', { name: 'In today’s money' })
  expect(button).toHaveAttribute('aria-checked', 'false')
  expect(growth).toHaveTextContent('$200')
  expect(screen.queryByText(/one inflation rate/)).toBeNull()
  fireEvent.click(button)
  expect(button).toHaveAttribute('aria-checked', 'true')
  expect(growth).toHaveTextContent('$100')
  expect(growth).toHaveTextContent('+9.1%')
  expect(screen.getByText(/one inflation rate of 10% a year/)).toBeInTheDocument()
  expect(captured.option.series.find(s => s.id === 'assets')!.data[0].value).toBeCloseTo(1100)
})

it('says why there is no today\'s money: no inflation, or the dashboard in another currency', () => {
  const { unmount } = renderWithSnapshot(<Example real={{ unavailable: 'no-inflation' }} />)
  expect(screen.getByRole('switch', { name: 'In today’s money' })).toHaveAttribute('aria-disabled', 'true')
  expect(screen.getByText(/Set the yearly inflation in Settings → General/)).toBeInTheDocument()
  expect(screen.getByRole('switch', { name: 'In today’s money' })).toHaveAccessibleDescription(/Set the yearly inflation/)
  unmount()
  renderWithSnapshot(<Example real={{ unavailable: 'other-currency', currency: 'RUB' }} />)
  expect(screen.getByText('Shown when the dashboard is in RUB, the inflation’s currency.')).toBeInTheDocument()
})

describe('growth a year', () => {
  const note = 'Growth a year and doubling time appear once the history spans a year.'
  const months = (n: number): HistoryPoint[] => Array.from({ length: n }, (_, i) => ({
    date: `${2030 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}-28`, assets: 100 + i, liabilities: 0, netWorth: 100 + i,
  }))
  it('a history shorter than a year says when the figures appear', () => {
    renderWithSnapshot(<Example data={months(4)} />)
    expect(screen.getByText(note)).toBeInTheDocument()
    expect(screen.queryByText(/Growth per year/)).toBeNull()
    expect(screen.queryByText('Net worth doubling time')).toBeNull()
  })
  it('a short window of a long history has neither the figures nor the note', () => {
    renderWithSnapshot(<Example data={months(24)} />)
    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    expect(screen.getByText('Growth per year (over 23 mo)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '3 months' }))
    expect(screen.queryByText(/Growth per year/)).toBeNull()
    expect(screen.queryByText(note)).toBeNull()
  })
})
