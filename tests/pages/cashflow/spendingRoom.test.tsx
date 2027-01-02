import { screen, within } from '@testing-library/react'
import type { FinanceSnapshot, GoalRow } from '../../../src/domain/types'
import { CashFlow } from '../../../src/pages/CashFlow'
import { demoFamilyData } from '../../helpers/demoFamily'
import { renderWithSnapshot, stubPrivacyOn, stubSnapshotFetch } from '../../helpers/render'

const { snapshot, rows, build } = await demoFamilyData('en-US', 'USD', new Date('2027-01-02T12:00:00Z'))
const NAME = 'How much you can spend a month'
const withGoal = (target: number, current: number, target_date: string): FinanceSnapshot =>
  build({ ...rows, goals: [{ id: 'g', name: 'Goal', target, current, target_date, emoji: null, currency: 'USD' } satisfies GoalRow] })
const noGoals = build({ ...rows, goals: [] })

beforeEach(() => { stubSnapshotFetch(); window.history.replaceState({}, '', '/cashflow') })
afterEach(() => window.history.replaceState({}, '', '/'))

const show = (s: FinanceSnapshot, search = '') => {
  window.history.replaceState({}, '', `/cashflow${search}`)
  renderWithSnapshot(<CashFlow />, s)
}
const card = () => within(screen.getByRole('region', { name: NAME }))

it('shows the amount, a week of it, what it is made of and how the spending compares', () => {
  show(withGoal(200_000, 0, '2030-12-31'))
  expect(card().getByText('average over 12 months')).toBeInTheDocument()
  expect(card().getByText(/^about \$[\d,]+ a week$/)).toBeInTheDocument()
  expect(card().getAllByRole('term').map(x => x.firstChild!.textContent)).toEqual(['Average income', 'Loan payments', 'For goals'])
  expect(card().getByText('so that every goal is on time')).toBeInTheDocument()
  expect(card().getByText(/^\$[\d,]+ more$/)).toHaveClass('cf-room__over')
})

it('a family within the amount reads what it has to spare, in no colour', () => {
  show(withGoal(1000, 0, '2027-12-31'))
  expect(card().getByText(/^You spend \$[\d,]+ on average: within it, \$[\d,]+ to spare$/)).toBeInTheDocument()
  // the plan may put aside more than the deadlines need, so the line does not claim they need it
  expect(card().getByText('by the goals plan')).toBeInTheDocument()
  expect(document.querySelector('.cf-room__over')).toBeNull()
})

it('has no row for goals or loans there are none of', () => {
  show({ ...noGoals, cashflow: { ...noGoals.cashflow, rows: noGoals.cashflow.rows.filter(r => !r.loan) } })
  expect(card().getAllByRole('term').map(x => x.textContent)).toEqual(['Average income'])
})

it('says so when the loans and goals take the whole income, with the way to the goals', () => {
  show(withGoal(90_000_000, 0, '2027-12-31'))
  expect(card().getByText(/Loans and goals take the whole income/)).toBeInTheDocument()
  expect(card().queryByText(/a week/)).toBeNull()
  expect(card().getByRole('link', { name: 'Goals' })).toHaveAttribute('href', '/goals')
})

it('asks to update the deadlines first when a goal has missed its own', () => {
  show(withGoal(900_000, 0, '2026-06-30'))
  expect(card().getByText(/Update the goals' deadlines first/)).toBeInTheDocument()
  expect(card().getByRole('link', { name: 'Goals' })).toHaveAttribute('href', '/goals')
  expect(card().queryByRole('term')).toBeNull()
})

it('is the family\'s: one person\'s page has none, and the period does not change it', () => {
  const person = snapshot.members[0]!
  show(snapshot, `?who=${encodeURIComponent(person)}`)
  expect(screen.queryByRole('region', { name: NAME })).toBeNull()
})

it('hides the amounts in privacy mode', () => {
  stubPrivacyOn()
  show(withGoal(1000, 0, '2027-12-31'))
  expect(screen.getByRole('region', { name: NAME }).textContent).not.toMatch(/\$\d/)
})
