// The account's balance by month with the year before.
import { screen } from '@testing-library/react'
import { shiftMonth } from '../../../src/domain/dates'
import { BalanceChart, type AccountWindow } from '../../../src/pages/admin/accounts/BalanceChart'
import { renderWithClient, stubPrivacyOn } from '../../helpers/render'

const LAST = '2031-05'
/** `n` month ends up to May 2031, oldest first, the values from `value(i)` */
const series = (n: number, value: (i: number) => number) =>
  Array.from({ length: n }, (_, i) => ({ month: shiftMonth(LAST, i - n + 1), value: value(i) }))
/** 36 months rising by 10, 20, 30, 40 in turn, March 2031 by 500 more */
const STEPS = [10, 20, 30, 40]
const rising = (() => {
  let v = 5000
  return series(36, i => (v += i === 0 ? 0 : STEPS[i % 4] + (i === 33 ? 500 : 0)))
})()

const chart = (window: AccountWindow, balances = rising) => <BalanceChart name="Harborline" currency="USD" balances={balances} lastMonth={LAST} window={window} />
const pointsOf = (el: Element) => el.getAttribute('points')!.split(' ').map(p => p.split(',').map(Number))

describe('BalanceChart', () => {
  it('draws the last 12 months, or the whole history', () => {
    const { container, rerender } = renderWithClient(chart('12'))
    expect(screen.getByRole('img', { name: 'Harborline: the balance by month, June 2030 – May 2031' })).toBeInTheDocument()
    expect(pointsOf(container.querySelector('.wchart__now polyline')!)).toHaveLength(12)
    rerender(chart('all'))
    expect(screen.getByRole('img', { name: 'Harborline: the balance by month, June 2028 – May 2031' })).toBeInTheDocument()
    expect(pointsOf(container.querySelector('.wchart__now polyline')!)).toHaveLength(36)
  })

  it('draws the year before on the same scale, only beside 12 months, and says which line is which', () => {
    const { container, rerender } = renderWithClient(chart('12'))
    const before = container.querySelector('.wchart__before polyline')!
    expect(pointsOf(before)).toHaveLength(12)
    const lowest = Math.max(...[...container.querySelectorAll('.wchart__tick')].map(l => Number(l.getAttribute('y1'))))
    expect(Math.max(...pointsOf(before).map(([, y]) => y))).toBeLessThanOrEqual(lowest)
    expect(screen.getByText('last year')).toBeInTheDocument()
    rerender(chart('all'))
    expect(container.querySelector('.wchart__before')).toBeNull()
    expect(screen.queryByText('last year')).toBeNull()
  })

  it('has no second line without a year before the window', () => {
    const { container } = renderWithClient(chart('12', rising.slice(-12)))
    expect(container.querySelector('.wchart__before')).toBeNull()
  })

  it('starts at the first balance, breaks at a missing month, and is not drawn for one month', () => {
    const { container, rerender } = renderWithClient(chart('12', rising.slice(-5).filter(b => b.month !== '2031-03')))
    expect(screen.getByRole('img', { name: /January 2031 – May 2031/ })).toBeInTheDocument()
    expect([...container.querySelectorAll('.wchart__now polyline')].map(l => pointsOf(l).length)).toEqual([2, 2])
    rerender(chart('12', rising.slice(-1)))
    expect(container.querySelector('svg')).toBeNull()
  })

  it('masks the amounts in privacy mode', () => {
    stubPrivacyOn()
    const { container } = renderWithClient(chart('12'), { dashboard: true })
    expect(container.textContent).not.toMatch(/\$/)
  })
})
