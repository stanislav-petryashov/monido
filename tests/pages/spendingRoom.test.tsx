import { fireEvent, screen, within } from '@testing-library/react'
import { spendingRoom } from '../../src/domain/spendingRoom'
import type { FinanceSnapshot, GoalRow } from '../../src/domain/types'
import { Overview } from '../../src/pages/Overview'
import { demoFamilyData } from '../helpers/demoFamily'
import { renderWithSnapshot, stubPrivacyOn, stubSnapshotFetch } from '../helpers/render'

const { snapshot, rows, build } = await demoFamilyData('en-US', 'USD', new Date('2027-01-02T12:00:00Z'))
const NAME = 'How much the family can spend a month'
const withGoal = (target: number, current: number, target_date: string): FinanceSnapshot =>
  build({ ...rows, goals: [{ id: 'g', name: 'Goal', target, current, target_date, emoji: null, currency: 'USD' } satisfies GoalRow] })
const noGoals = build({ ...rows, goals: [] })
const usd = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`

vi.mock('../../src/components/charts/echarts', () => import('../helpers/echartsStub'))
vi.mock('echarts-for-react/lib/core', () => import('../helpers/echartsStub'))

beforeEach(() => { stubSnapshotFetch() })

const show = (s: FinanceSnapshot) => {
  renderWithSnapshot(<Overview />, s)
  return spendingRoom(s)!
}
const card = () => within(screen.getByRole('region', { name: NAME }))
const spoken = () => card().getByRole('img').getAttribute('aria-label')
const width = (part: string) => parseFloat(document.querySelector<HTMLElement>(`.room-bar__${part}`)!.style.width)
const ticks = () => [...document.querySelectorAll<HTMLElement>('.room-bar .bar-tick')].map(x => parseFloat(x.style.left))

it('is one bar: the loans, the goals and what is left of the income, with the month and the usual marked on it', () => {
  const r = show(withGoal(160_000, 0, '2030-12-31'))
  expect(r.spare).toBeLessThan(0)
  expect(card().getByText(usd(r.room))).toBeInTheDocument()
  expect(card().getByText(/^about \$[\d,]+ a week$/)).toBeInTheDocument()
  // the bar is as long as what is usually spent: the income ends before it, the rest is the tail
  const whole = r.loans + r.goals + r.living
  expect(width('loans')).toBeCloseTo(r.loans / whole * 100, 1)
  expect(width('goals')).toBeCloseTo(r.goals / whole * 100, 1)
  expect(width('room')).toBeCloseTo(r.room / whole * 100, 1)
  expect(width('over')).toBeCloseTo(-r.spare / whole * 100, 1)
  expect(ticks()).toHaveLength(2)
  expect(ticks()[1]).toBeCloseTo(100, 1)
  expect(card().getByText(`Over 12 months you spent ${usd(r.living)} a month on average, ${usd(-r.spare)} more.`)).toBeVisible()
  expect(card().getByText('November')).toBeInTheDocument()
  expect(card().getByText('average')).toBeInTheDocument()
  expect(spoken()).toBe(`Of the average income of ${usd(r.income)}, loans take ${usd(r.loans)} and goals ${usd(r.goals)}; ${usd(r.room)} can be spent. November: ${card().getByText('November').querySelector('strong')!.textContent}.`)
})

it('a family within the amount has no tail', () => {
  const r = show(withGoal(1000, 0, '2027-12-31'))
  expect(document.querySelector('.room-bar__over')).toBeNull()
  expect(width('room') + width('goals') + width('loans')).toBeCloseTo(100, 1)
  expect(card().getByText(`Over 12 months you spent ${usd(r.living)} a month on average, ${usd(r.spare)} to spare.`)).toBeVisible()
})

it('has no part for goals or loans there are none of', () => {
  show({ ...noGoals, cashflow: { ...noGoals.cashflow, rows: noGoals.cashflow.rows.filter(r => !r.loan) }, openLoans: [] })
  expect(document.querySelector('.room-bar__loans, .room-bar__goals')).toBeNull()
  expect(card().queryByText(/^(loans|goals)$/)).toBeNull()
})

it('loans and goals over the whole income: nothing to spend, the goals end at the income', () => {
  show(withGoal(90_000_000, 0, '2027-12-31'))
  expect(card().getByText('$0')).toBeInTheDocument()
  expect(card().queryByText(/a week/)).toBeNull()
  expect(document.querySelector('.room-bar__room')).toBeNull()
  expect(width('over')).toBeGreaterThan(50)
  expect(card().queryByRole('link')).toBeNull()
})

it('months without income say so instead of a bar', () => {
  const none = { ...noGoals, income: { months: [] }, cashflow: { ...noGoals.cashflow, avg12m: { ...noGoals.cashflow.avg12m, incomePerMonth: 0, netPerMonth: -noGoals.cashflow.avg12m.expensePerMonth } } }
  show(none)
  expect(card().getByText('There was no regular income.')).toBeInTheDocument()
  expect(card().queryByRole('img')).toBeNull()
})

it('a goal past its deadline is left out, in words for a screen reader only', () => {
  show(withGoal(900_000, 0, '2026-06-30'))
  expect(document.querySelector('.room-bar__goals')).toBeNull()
  expect(spoken()).toMatch(/ Without the goal whose deadline has come: Goal\.$/)
  expect(card().queryByText(/deadline/)).toBeNull()
})

it('one person\'s Overview has their part of it', () => {
  const r = show(withGoal(1000, 0, '2027-12-31'))
  const share = card().getAllByRole('listitem')[0]!.querySelector('.row-list__value')!.textContent!
  const { member, living } = r.people[0]!
  fireEvent.click(screen.getByRole('button', { name: member }))
  expect(screen.queryByRole('region', { name: NAME })).toBeNull()
  const own = screen.getByRole('region', { name: `${member} can spend a month` })
  expect(own).toHaveTextContent(`${share}of ${usd(r.room)} for the whole family`)
  expect(own).toHaveTextContent(`average ${usd(living)}`)
})

it('with nothing to spend a person\'s part is zero, not missing', () => {
  const r = show(withGoal(90_000_000, 0, '2027-12-31'))
  fireEvent.click(screen.getByRole('button', { name: r.people[0]!.member }))
  expect(screen.getByRole('region', { name: `${r.people[0]!.member} can spend a month` })).toHaveTextContent('$0of $0 for the whole family')
})

it('the only one who spends has the whole amount, with no list of one on the family\'s card', () => {
  const { member } = spendingRoom(snapshot)!.people[0]!
  const r = show({ ...noGoals, cashflow: { ...noGoals.cashflow, rows: noGoals.cashflow.rows.map(x => ({ ...x, member })) } })
  expect(card().queryByRole('list')).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: member }))
  expect(screen.getByRole('region', { name: `${member} can spend a month` })).toHaveTextContent(`${usd(r.room)}of ${usd(r.room)}`)
})

it('a last month without an exchange rate has no mark of its own', () => {
  const rows = snapshot.cashflow.rows.map(r => (r.month === snapshot.asOf.closedMonth && !r.loan ? { ...r, expenseBase: null } : r))
  show({ ...snapshot, cashflow: { ...snapshot.cashflow, rows } })
  expect(ticks()).toHaveLength(1)
  expect(card().queryByText('November')).toBeNull()
})

it('says what each of them can spend beside what they usually do, and the shares add up to the amount', () => {
  const r = show(withGoal(1000, 0, '2027-12-31'))
  const rows = within(card().getByRole('list', { name: 'By family member' })).getAllByRole('listitem')
  expect(rows).toHaveLength(r.people.length)
  const shares = rows.map(row => Number(row.querySelector('.row-list__value')!.textContent!.replace(/\D/g, '')))
  expect(usd(shares.reduce((a, b) => a + b, 0))).toBe(document.querySelector('.spending-room .household-review__total')!.textContent)
  expect(rows[0]).toHaveTextContent(`${r.people[0]!.member}average ${usd(r.people[0]!.living)}${usd(shares[0]!)}`)
})

it('with nothing to spend there is nothing to share out', () => {
  show(withGoal(90_000_000, 0, '2027-12-31'))
  expect(card().queryByRole('list')).toBeNull()
})

it('hides the amounts in privacy mode, and the shares with them', () => {
  stubPrivacyOn()
  show(withGoal(1000, 0, '2027-12-31'))
  expect(screen.getByRole('region', { name: NAME }).innerHTML).not.toMatch(/\$\d/)
  expect(document.querySelectorAll('.room-bar i')).toHaveLength(0)
  expect(ticks()).toHaveLength(0)
})
