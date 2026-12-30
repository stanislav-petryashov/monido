import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { useChartFrame } from '../../../src/components/charts/useChartFrame'
import { PeriodLine } from '../../../src/components/charts/PeriodLine'
import { renderWithClient } from '../../helpers/render'

it('measures a frame appearing after an empty state and reconnects when it returns', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
  let pixels = 512
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(() => pixels)
  function ConditionalChart() {
    const [shown, setShown] = useState(false)
    const { ref, width } = useChartFrame(700)
    return <><button onClick={() => setShown(s => !s)}>Toggle</button>{shown && <svg ref={ref} data-testid="frame" viewBox={`0 0 ${width} 100`} />}</>
  }
  const count = document.querySelectorAll('.chart-type-probe').length
  render(<ConditionalChart />)
  fireEvent.click(screen.getByText('Toggle'))
  expect(screen.getByTestId('frame')).toHaveAttribute('viewBox', '0 0 512 100')
  fireEvent.click(screen.getByText('Toggle'))
  expect(document.querySelectorAll('.chart-type-probe')).toHaveLength(count)
  pixels = 640
  fireEvent.click(screen.getByText('Toggle'))
  expect(screen.getByTestId('frame')).toHaveAttribute('viewBox', '0 0 640 100')
})

it('fits the SVG to its container and gives enlarged text its own geometry', () => {
  const callbacks: (() => void)[] = []
  vi.stubGlobal('ResizeObserver', class { constructor(callback: () => void) { callbacks.push(callback) } observe() {} disconnect() {} })
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(512)
  document.documentElement.style.fontSize = '32px'
  document.documentElement.style.setProperty('--fs-meta', '.75rem')
  const points = [{ month: '2026-01', value: 100 }, { month: '2026-02', value: 200 }]
  try {
    const { container } = renderWithClient(<PeriodLine points={points} from={null} fmtCompact={String} label="History" />)
    const svg = container.querySelector('svg')!
    const width = () => Number(svg.getAttribute('viewBox')!.split(' ')[2])
    expect(width()).toBe(256)
    document.documentElement.style.fontSize = '48px'
    act(() => callbacks.forEach(callback => callback()))
    expect(width()).toBeCloseTo(512 / 3)
  } finally {
    document.documentElement.style.removeProperty('font-size')
    document.documentElement.style.removeProperty('--fs-meta')
  }
})

it('raises the digits of the scale until no two labels read alike (zh-CN counts in 万 and 亿)', async () => {
  const { withLanguage } = await import('../../helpers/i18n')
  const { fmtCompactCurrency } = await import('../../../src/lib/formatters')
  await withLanguage('zh-CN', () => {
    const points = [{ month: '2026-01', value: 100_000_000 }, { month: '2026-02', value: 101_500_000 }]
    const { container } = renderWithClient(<PeriodLine points={points} from={null} fmtCompact={(v, digits) => fmtCompactCurrency(v, 'RUB', digits)} label="History" />)
    const labels = [...container.querySelectorAll('.period-line__t[text-anchor="end"][dominant-baseline]')].map(e => e.textContent)
    expect(labels.length).toBeGreaterThan(1)
    expect(new Set(labels).size).toBe(labels.length)
  })
})

it('draws a month alone between empty ones as a point', () => {
  const points = [10, null, 20, 30].map((value, i) => ({ month: `2026-0${i + 1}`, value }))
  const { container } = renderWithClient(<PeriodLine points={points} from={null} fmtCompact={String} label="History" />)
  expect(container.querySelectorAll('.wchart__past circle')).toHaveLength(1)
  expect(container.querySelectorAll('.wchart__past polyline')).toHaveLength(1)
})
