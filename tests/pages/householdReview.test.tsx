import { fireEvent, screen } from '@testing-library/react'
import { HouseholdReview } from '../../src/pages/overview/HouseholdReview'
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

it('masks amounts and omits proportional bars in privacy mode', () => {
  stubPrivacyOn()
  const { container } = show()
  expect(container.textContent).toContain('•••')
  expect(container.textContent).not.toContain('$')
  expect(container.querySelector('.household-review__track')).toBeNull()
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
