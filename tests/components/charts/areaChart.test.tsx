import { act, fireEvent, render, screen } from '@testing-library/react'
import type { EChartsType } from 'echarts/core'
import { AreaChart } from '../../../src/components/charts/AreaChart'
import { buildCapitalHistory } from '../../../src/lib/capitalHistory'
import { stubPhone } from '../../helpers/render'
import { PrivacyContext } from '../../../src/lib/privacy'
import { ThemeContext } from '../../../src/lib/themeState'

interface Captured {
  option: { grid: { right: number }; xAxis: { boundaryGap: boolean; axisLabel: { showMaxLabel: boolean }; axisPointer: { show: boolean } }; animation: boolean; tooltip: { showContent: boolean; triggerOn: string }; aria: { label: { description: string } }; yAxis: { axisLabel: { formatter: (v: number) => string } }; series: { id: string; connectNulls: boolean; areaStyle?: unknown; data: ({ value: number | null } | number | null)[] }[] }
  onChartReady: (chart: EChartsType) => void
  onEvents: Record<string, (event: unknown, chart: EChartsType) => void>
  replaceMerge: string[]
}
let captured: Captured
vi.mock('../../../src/components/charts/echarts', () => import('../../helpers/echartsStub'))
vi.mock('echarts-for-react/lib/core', () => ({ default: (props: Captured) => { captured = props; return null } }))
const history = [
  { date: '2031-01-31', assets: 100, liabilities: 20, netWorth: 80 },
  { date: '2031-03-31', assets: 150, liabilities: 10, netWorth: 140 },
]
const props = { model: buildCapitalHistory(history, 'all'), selectedMonth: '2031-03', onSelectMonth: vi.fn(), height: 240 }
let frames: Map<number, FrameRequestCallback>, nextFrame: number
beforeEach(() => {
  frames = new Map(); nextFrame = 0
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => { frames.set(++nextFrame, cb); return nextFrame })
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id))
})
function flush() { act(() => { const pending = [...frames.values()]; frames.clear(); pending.forEach(cb => cb(0)) }) }
function fakeChart() {
  const listeners = new Map<string, () => void>()
  const chart = { isDisposed: () => false, convertToPixel: () => 90, getHeight: () => 240, containPixel: () => true,
    on: (name: string, cb: () => void) => listeners.set(name, cb), off: (name: string) => listeners.delete(name),
    dispatchAction: vi.fn(() => listeners.get('finished')?.()) }
  return { chart: chart as unknown as EChartsType, listeners, dispatch: chart.dispatchAction }
}
const ends = (c: HTMLElement) => [...c.querySelectorAll('.capital-chart__end')].map(e => e.textContent)
it('draws what there is and the debts, net worth filled between them, gaps left open', () => {
  render(<AreaChart {...props} />)
  const data = (id: string) => captured.option.series.find(s => s.id === id)!.data.map(p => p !== null && typeof p === 'object' ? p.value : p)
  expect(captured.option.series.map(s => s.id)).toEqual(['fill-base', 'fill', 'fill-under', 'assets', 'debts'])
  expect(data('assets')).toEqual([100, null, 150])
  expect(data('debts')).toEqual([20, null, 10])
  expect(data('fill')).toEqual([80, null, 140])
  expect(data('fill-under')).toEqual([0, null, 0])
  expect(captured.replaceMerge).toEqual(['series'])
})
it('names the lines at their ends with the chosen month\'s amounts, and goes back to the latest month when the pointer leaves', () => {
  const { container, rerender } = render(<AreaChart {...props} />)
  expect(ends(container)).toEqual(['all you have$150', 'net worth$140', 'debts$10'])
  expect(captured.option.xAxis.axisPointer.show).toBe(false)
  rerender(<AreaChart {...props} selectedMonth="2031-01" />)
  expect(ends(container)).toEqual(['all you have$100', 'net worth$80', 'debts$20'])
  expect(captured.option.xAxis.axisPointer.show).toBe(true)
  fireEvent.pointerLeave(container.querySelector('.capital-chart__plot')!)
  expect(props.onSelectMonth).toHaveBeenLastCalledWith('2031-03', 'pointer')
})
it('without debts there is one line, net worth; debts over the assets are filled as a minus', () => {
  const free = history.map(p => ({ ...p, liabilities: 0, netWorth: p.assets }))
  const { container, rerender } = render(<AreaChart {...props} model={buildCapitalHistory(free, 'all')} />)
  expect(captured.option.series.map(s => s.id)).toEqual(['fill-base', 'fill', 'fill-under', 'assets'])
  expect(ends(container)).toEqual(['net worth$150'])
  rerender(<AreaChart {...props} model={buildCapitalHistory([history[0], { date: '2031-03-31', assets: 100, liabilities: 130, netWorth: -30 }], 'all')} />)
  expect(captured.option.series.find(s => s.id === 'fill-under')!.data.at(-1)).toBe(-30)
  expect(ends(container)[1]).toBe('net worth−$30')
})
it('Overview leaves room on the right for the last month\'s label, centred on the plot\'s edge', () => {
  render(<AreaChart {...props} overview />)
  expect(captured.option.xAxis).toMatchObject({ boundaryGap: false, axisLabel: { showMaxLabel: true } })
  expect(captured.option.grid.right).toBeGreaterThanOrEqual(24)
})
it('updates visible, hidden and accessible money on privacy change without cached HTML', () => {
  const { rerender, container } = render(<AreaChart {...props} />)
  const { chart } = fakeChart()
  act(() => captured.onChartReady(chart)); flush()
  act(() => captured.onEvents.updateaxispointer({ axesInfo: [{ axisDim: 'x', axisIndex: 0, value: 2 }] }, chart))
  expect(container.textContent).toContain('$140')
  rerender(<PrivacyContext.Provider value={{ hidden: true, toggle: () => {} }}><AreaChart {...props} /></PrivacyContext.Provider>)
  expect(container.textContent).not.toContain('$140')
  expect(captured.option.aria.label.description).not.toContain('$140')
  expect(captured.option.yAxis.axisLabel.formatter(12345)).toBe('•••')
  expect(captured.option.tooltip).toMatchObject({ showContent: false, triggerOn: 'none' })
  expect(captured.option.animation).toBe(false)
})
it('replays on initial ready, rejects stale events and deduplicates finished updates', () => {
  const { unmount } = render(<AreaChart {...props} />)
  const first = fakeChart(), second = fakeChart()
  act(() => captured.onChartReady(first.chart)); flush(); flush()
  expect(first.dispatch).toHaveBeenCalledTimes(1)
  act(() => captured.onChartReady(second.chart)); flush()
  expect(first.listeners.size).toBe(0)
  act(() => captured.onEvents.updateaxispointer({ axesInfo: [{ axisDim: 'x', axisIndex: 0, value: 0 }] }, first.chart))
  expect(props.onSelectMonth).not.toHaveBeenCalled()
  for (const value of [NaN, -1, 20, '1', null]) act(() => captured.onEvents.updateaxispointer({ axesInfo: [{ axisDim: 'x', axisIndex: 0, value }] }, second.chart))
  expect(props.onSelectMonth).not.toHaveBeenCalled()
  act(() => captured.onEvents.updateaxispointer({ axesInfo: [{ axisDim: 'x', axisIndex: 0, value: 1 }] }, second.chart))
  expect(props.onSelectMonth).toHaveBeenCalledWith('2031-02', 'pointer')
  unmount()
  expect(second.listeners.size).toBe(0)
  expect(frames.size).toBe(0)
})
it('replays same-coordinate data changes and restores the pointer after a theme remount', () => {
  const { rerender } = render(<AreaChart {...props} />)
  const first = fakeChart()
  act(() => captured.onChartReady(first.chart)); flush(); flush()
  rerender(<AreaChart {...props} model={buildCapitalHistory(history.map(p => ({ ...p, netWorth: p.netWorth * 2 })), 'all')} />)
  flush(); flush()
  expect(first.dispatch).toHaveBeenCalledTimes(2)
  rerender(<ThemeContext.Provider value="dark"><AreaChart {...props} /></ThemeContext.Provider>)
  const second = fakeChart()
  act(() => captured.onChartReady(second.chart)); flush(); flush()
  expect(second.dispatch).toHaveBeenCalledTimes(1)
})
it('announces keyboard selection without cached money or hover spam', () => {
  const { container } = render(<AreaChart {...props} />)
  fireEvent.keyDown(screen.getByRole('group', { name: 'Net worth history' }), { key: 'ArrowLeft' })
  expect(props.onSelectMonth).toHaveBeenCalledWith('2031-02', 'keyboard')
  expect(container.querySelector('[aria-live]')).toBeInTheDocument()
})

it('on a phone the chosen month stands above the plot from the start, and nothing floats over the line', () => {
  stubPhone()
  const { container, rerender } = render(<AreaChart {...props} overview />)
  const line = container.querySelector('.capital-chart__readout')!
  expect(line).toHaveTextContent('March 2031')
  expect(line).toHaveTextContent('$140')
  expect(line.compareDocumentPosition(container.querySelector('.capital-chart__plot')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  // the description for a screen reader says it already
  expect(line).toHaveAttribute('aria-hidden', 'true')
  const { chart } = fakeChart()
  act(() => captured.onChartReady(chart)); flush()
  act(() => captured.onEvents.updateaxispointer({ axesInfo: [{ axisDim: 'x', axisIndex: 0, value: 2 }] }, chart))
  expect(container.querySelector('.capital-chart__tooltip')).toBeNull()
  // a month without data keeps its rows, so the chart does not jump
  rerender(<AreaChart {...props} overview selectedMonth="2031-02" />)
  expect(line.querySelectorAll('dd')).toHaveLength(1)
  rerender(<PrivacyContext.Provider value={{ hidden: true, toggle: () => {} }}><AreaChart {...props} overview /></PrivacyContext.Provider>)
  expect(container.querySelector('.capital-chart__readout')).toHaveTextContent('•••')
  expect(container.textContent).not.toContain('$140')
})
it.each([['2031-03', 2, 'right'], ['2031-01', 0, 'left']] as const)('on a wide screen the tooltip of %s stands beside the point, on the side with room', (month, value, edge) => {
  const { container } = render(<AreaChart {...props} overview selectedMonth={month} />)
  const { chart } = fakeChart()
  act(() => captured.onChartReady(chart)); flush()
  act(() => captured.onEvents.updateaxispointer({ axesInfo: [{ axisDim: 'x', axisIndex: 0, value }] }, chart))
  const style = container.querySelector<HTMLElement>('.capital-chart__tooltip')!.style
  expect([style.left, style.right].map(v => v !== '')).toEqual(edge === 'left' ? [true, false] : [false, true])
  expect(container.querySelector('.capital-chart__readout')).toBeNull()
})

it('Overview draws net worth as a line without a fill: the axis does not start at zero', () => {
  render(<AreaChart {...props} overview />)
  expect(captured.option.series[0].areaStyle).toBeUndefined()
})
