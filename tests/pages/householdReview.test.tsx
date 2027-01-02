import { fireEvent, screen } from '@testing-library/react'
import { HouseholdReview } from '../../src/pages/overview/HouseholdReview'
import type { MonthChange } from '../../src/domain/types'
import { demoFamilyData } from '../helpers/demoFamily'
import { renderWithSnapshot, stubPrivacyOn } from '../helpers/render'

const { snapshot } = await demoFamilyData()
const show = (s = snapshot) => renderWithSnapshot(<HouseholdReview snapshot={s} />, s)

it('compares the latest closed month and expands its spending categories', () => {
  show()
  expect(screen.getByRole('heading', { name: 'September for the family' })).toBeVisible()
  expect(screen.getByText(/^this month, .+ in August$/)).toBeVisible()
  fireEvent.click(screen.getByRole('button', { name: 'Expenses' }))
  const expand = screen.getByRole('button', { name: /All categories/ })
  // four categories and what none of them explains, last and without a bar
  const rows = screen.getAllByRole('listitem')
  expect(rows).toHaveLength(5)
  expect(rows[4]).toHaveTextContent(/^Not split/)
  expect(rows[4]!.querySelector('.household-review__track')).toBeNull()
  fireEvent.click(expand)
  expect(screen.getAllByRole('listitem').length).toBeGreaterThan(5)
  expect(screen.getByRole('button', { name: 'Show fewer' })).toHaveAttribute('aria-expanded', 'true')
})

it('shows missing months and partial amounts without substituting a previous month', () => {
  show({ ...snapshot, capitalChange: [...snapshot.capitalChange!, { month: '2026-10', reason: 'no_balance' }] })
  expect(screen.getByRole('heading', { name: 'October for the family' })).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Expenses' })).toBeNull()
  expect(screen.queryByRole('list')).toBeNull()
})

it('a month that adds up has no row for what is left of rounding', () => {
  const last = snapshot.capitalChange.at(-1)!
  show({ ...snapshot, capitalChange: [...snapshot.capitalChange.slice(0, -1), { ...last, rows: { ...(last as MonthChange).rows, unexplained: 0.3 } } as MonthChange] })
  expect(screen.queryByText('Unexplained')).toBeNull()
})

it('masks amounts and omits proportional bars in privacy mode', () => {
  stubPrivacyOn()
  const { container } = show()
  expect(container.textContent).toContain('•••')
  expect(container.textContent).not.toContain('$')
  expect(container.querySelector('.household-review__track')).toBeNull()
})

it('a month with no category yet: the loan payments are a row of their own, not part of what is left to split', () => {
  const month = snapshot.asOf.closedMonth!
  show({ ...snapshot, spending: { ...snapshot.spending, months: snapshot.spending.months.filter(m => m.month !== month) } })
  fireEvent.click(screen.getByRole('button', { name: 'Expenses' }))
  const rows = screen.getAllByRole('listitem').map(r => r.textContent)
  expect(rows).toHaveLength(2)
  expect(rows[0]).toMatch(/^Loan payments/)
  const amount = (text: string | null) => Number(/\$([\d,]+)$/.exec(text ?? '')![1]!.replace(/,/g, ''))
  const loans = snapshot.cashflow.rows.filter(r => r.loan && r.month === month).reduce((sum, r) => sum + r.expenseBase!, 0)
  const all = snapshot.cashflow.rows.filter(r => r.month === month).reduce((sum, r) => sum + (r.expenseBase ?? 0), 0)
  expect(amount(rows[0]!)).toBe(Math.round(loans))
  expect(amount(rows[1]!)).toBe(Math.round(all - loans))
})

describe('the first month, with nothing before it to compare', () => {
  const first = () => {
    const last = snapshot.capitalChange!.at(-1)!
    return { ...snapshot, capitalChange: [{ month: last.month, reason: 'no_previous' as const }] }
  }

  it('shows the spending at once, with no switch and no apology', () => {
    show(first())
    expect(screen.queryByRole('button', { name: 'Expenses' })).toBeNull()
    expect(screen.getAllByRole('listitem').length).toBeGreaterThan(0)
    expect(screen.queryByText(/first month/i)).toBeNull()
  })

  it('has no card at all when spending is not tracked', () => {
    const s = first()
    const { container } = show({ ...s, trackFlows: false, cashflow: { ...s.cashflow, rows: [] } })
    expect(container.querySelector('.household-review')).toBeNull()
  })
})
