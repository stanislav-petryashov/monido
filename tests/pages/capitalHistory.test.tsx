import { useState } from 'react'
import { fireEvent, screen } from '@testing-library/react'
import { CapitalHistory } from '../../src/pages/cashflow/CapitalHistory'
import { changeHistory } from '../../src/domain/capitalStory'
import type { ChangeRowKey, MonthChange, MonthChangeGap } from '../../src/domain/types'
import { renderWithSnapshot } from '../helpers/render'

// The mockup's year, in thousands: you added, markets and rates, the unexplained rest
const YEAR: [string, number, number, number][] = [
  ['2025-04', 100, 60, -5], ['2025-05', 95, -20, 3], ['2025-06', 110, 80, -4], ['2025-07', 90, 40, 0], ['2025-08', 105, -120, -6],
  ['2025-09', 98, 30, 2], ['2025-10', 120, 150, -3], ['2025-11', 100, -60, -8], ['2025-12', 180, 90, -10], ['2026-01', 70, 40, -2],
  ['2026-02', 102, -30, 4], ['2026-03', 107, -350, -12],
]
function year(): (MonthChange | MonthChangeGap)[] {
  let nw = 11_079_000
  return YEAR.map(([month, you, markets, rest]) => {
    const rows: Partial<Record<ChangeRowKey, number>> = { saved: you * 1000, debtPaid: 0, investments: 0, fx: markets * 1000, property: 0, unexplained: rest * 1000 }
    const end = nw + (you + markets + rest) * 1000
    const m: MonthChange = { month, form: 'tracked', start: nw, end, rows, items: {}, pairs: [], candidates: [], rates: [] }
    nw = end
    return m
  })
}
const window12 = YEAR.map(([m]) => m)
const money = (v: number) => `${v < 0 ? '−' : ''}$${Math.abs(v).toLocaleString('en-US')}`
const show = (o: { all?: (MonthChange | MonthChangeGap)[]; compact?: boolean; band?: boolean; fmt?: (v: number) => string } = {}) => {
  const onPick = vi.fn()
  renderWithSnapshot(<CapitalHistory history={changeHistory(o.all ?? year(), window12)} period={['2026-03']} onPick={onPick}
    fmt={o.fmt ?? money} compact={o.compact ?? false} band={o.band ?? true} />)
  return onPick
}

describe('CapitalHistory', () => {
  it('draws what you added and what prices did as two charts, each with its total', () => {
    show()
    const labels = [...document.querySelectorAll('.ch__name, .ch__end')].map(n => n.textContent)
    expect(labels).toEqual(['You: saved and paid off debt', '+$1,277,000', 'Prices and exchange rates', '−$131,000'])
    expect(screen.getByText('largest difference: +$257,000, January 2026')).toBeInTheDocument()
    expect(screen.getByText(/^The lower chart is enlarged/)).toBeInTheDocument()
  })

  it('names each month button from its figures and picks it', () => {
    const onPick = show()
    const october = screen.getByRole('button', { name: /^October 2025\. Net worth: \+\$925,000\. You saved yourselves: \+\$718,000\. Prices, rates and unexplained: \+\$207,000/ })
    fireEvent.click(october)
    expect(onPick).toHaveBeenCalledWith('2025-10')
  })

  it('shows the month in the tooltip on focus, split as in the bridge', () => {
    show()
    fireEvent.focus(screen.getByRole('button', { name: /^October 2025/ }))
    const tip = document.querySelector('.ch-tip')!
    expect(tip.textContent).toContain('cumulative since 03/31/2025')
    expect(tip.textContent).toContain('+$220,000')
    expect(tip.textContent).toContain('October alone+$267,000')
  })

  it('keeps a hidden table of the window for screen readers', () => {
    show()
    const rows = [...document.querySelectorAll('table.sr-only tbody tr')]
    expect(rows).toHaveLength(12)
    expect(rows[11].textContent).toContain('+$1,146,000')
  })

  it('masks every amount in privacy mode', () => {
    show({ fmt: () => '•••' })
    const texts = [...document.querySelectorAll('.ch text, table.sr-only td')].map(n => n.textContent ?? '')
    expect(texts.some(t => /\$|\d{3}/.test(t.replace(/\d{4}/g, '')))).toBe(false)
    expect(screen.getByRole('button', { name: /^October 2025/ }).getAttribute('aria-label')).not.toMatch(/\$/)
  })

  it('breaks the line at a gap month', () => {
    const all = year()
    all[4] = { month: '2025-08', reason: 'no_rate' }
    show({ all })
    const d = document.querySelector('.ch__line--own')!.getAttribute('d')!
    expect(d.match(/M/g)).toHaveLength(2)
  })

  it('totals the latest month with flows', () => {
    const all = year()
    const last = all[11] as MonthChange
    all[11] = { ...last, form: 'balances', rows: { accounts: last.end - last.start, debtPaid: 0, fx: 0, property: 0 } }
    show({ all })
    expect(document.querySelector('.ch__end')).toHaveTextContent('+$1,170,000')
  })

  it('draws no chart without income and expenses, and says when it will', () => {
    show({ all: year().map(m => ({ ...m, form: 'balances', rows: { accounts: 1, debtPaid: 0, fx: 0, property: 0 } }) as MonthChange) })
    expect(document.querySelector('svg.ch')).toBeNull()
    expect(screen.getByText('What you added yourselves shows once you track income and expenses.')).toBeInTheDocument()
  })

  it('a month browsed on a phone gives way when it leaves the window', () => {
    // the page keeps the chart mounted while its period moves: the history and the period change, the browsed month stays
    function Page() {
      const [late, setLate] = useState(true)
      return <>
        <button type="button" onClick={() => setLate(false)}>Move to December 2025</button>
        <CapitalHistory history={late ? changeHistory(year(), window12) : changeHistory(year().slice(0, 9), window12.slice(0, 9))}
          period={late ? ['2026-03'] : ['2025-12']} onPick={() => {}} fmt={money} compact />
      </>
    }
    renderWithSnapshot(<Page />)
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(document.querySelector('.ch-month')!.textContent).toContain('February 2026')
    fireEvent.click(screen.getByRole('button', { name: 'Move to December 2025' }))
    expect(document.querySelector('.ch-month')?.textContent).toContain('December 2025')
  })

  it('says which months the charts leave out', () => {
    const all = year()
    all[4] = { month: '2025-08', reason: 'no_rate' }
    show({ all })
    expect(screen.getByText('August 2025: cannot be broken down')).toBeInTheDocument()
  })

  it('draws no period band for a year', () => {
    show({ band: false })
    expect(document.querySelector('.ch__period')).toBeNull()
  })

  it('shows the month details under the chart on a phone', () => {
    const onPick = show({ compact: true })
    expect(document.querySelector('.ch-month')!.textContent).toContain('March 2026')
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
    fireEvent.click(screen.getByRole('button', { name: 'Show February 2026 above' }))
    expect(onPick).toHaveBeenCalledWith('2026-02')
  })
})
