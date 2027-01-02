import { screen } from '@testing-library/react'
import { StabilityCard } from '../../../src/modules/health/StabilityCard'
import { healthClient } from '../../../src/modules/health/client'
import { i18n } from '../../../src/i18n/client'
import type { FinanceSnapshot } from '../../../src/domain/types'
import { makeSnapshot } from '../../helpers/snapshot'
import { renderWithSnapshot, stubSnapshotFetch } from '../../helpers/render'

/** The Health module's rows on the second floor */
const todo = (s: FinanceSnapshot) => healthClient.overview!.todo!(s, i18n.t, String)

beforeEach(stubSnapshotFetch)
it('does not turn absent passive income into a critical stability verdict or priority warning', () => {
  const base = makeSnapshot()
  const metrics = Object.fromEntries(Object.entries(base.health!.metrics).map(([key, metric]) => [key, { ...metric, zone: key === 'fi_rate' ? 'red' : 'green' }]))
  const snapshot = makeSnapshot({ health: { composite: 70, metrics } })
  renderWithSnapshot(<StabilityCard />, snapshot)
  expect(screen.queryAllByText(/^Critical/)).toHaveLength(0)
  expect(todo(snapshot)).toEqual([])
})
/** A question's card */
const question = (name: string) => screen.getByRole('heading', { name }).closest('section')!

it.each([['emergency_months', 'Is there a reserve?'], ['debt_payment_ratio', 'Do debts weigh on you?']] as const)('keeps actual %s risk visible', (key, name) => {
  const base = makeSnapshot()
  renderWithSnapshot(<StabilityCard />, makeSnapshot({ health: { ...base.health!, metrics: { [key]: { value: key === 'emergency_months' ? 0 : 60, zone: 'red' } } } }))
  expect(question(name)).toHaveTextContent('Critical')
  expect(question('Is the money growing?')).toHaveTextContent('No data')
})

it('a question takes the worst zone of its metrics', () => {
  renderWithSnapshot(<StabilityCard />, makeSnapshot({ health: { composite: 50, metrics: {
    debt_payment_ratio: { value: 20, zone: 'excellent' }, debt_to_asset: { value: 30, zone: 'green' }, avg_debt_rate: { value: 14, zone: 'amber' }, consumer_debt_months: { value: 1, zone: 'green' },
    savings_rate: { value: -5, zone: 'red' }, real_growth_yoy: { value: -2, zone: 'red' },
  } } }))
  expect(question('Do debts weigh on you?')).toHaveTextContent('Loan payments take 20% of income. Debts are 30% of all you own. Banks charge 14% a year.14% a yearNeeds work')
  expect(question('Is the money growing?')).toHaveTextContent('You spend more than you earn. Over the year net worth fell 2% behind prices.−5% of incomeCritical')
})

it('growth of about nothing is level with prices', () => {
  renderWithSnapshot(<StabilityCard />, makeSnapshot({ health: { composite: 50, metrics: { real_growth_yoy: { value: -0.03, zone: 'amber' } } } }))
  expect(question('Is the money growing?')).toHaveTextContent('Over the year net worth kept level with prices.level with pricesNeeds work')
})

it('says there are no debts instead of zeros', () => {
  renderWithSnapshot(<StabilityCard />, makeSnapshot({ health: { composite: 90, metrics: { debt_payment_ratio: { value: 0, zone: 'excellent' }, debt_to_asset: { value: 0, zone: 'excellent' } } } }))
  expect(question('Do debts weigh on you?')).toHaveTextContent('No debts.noneExcellent')
})

it('does not announce unavailable stability metrics when only independence metrics are null', () => {
  const base = makeSnapshot()
  const metrics = Object.fromEntries(Object.entries(base.health!.metrics).map(([key, metric]) => [key, { ...metric, zone: key === 'fi_rate' ? null : 'green' }]))
  expect(todo(makeSnapshot({ health: { composite: 70, metrics } }))).toEqual([])
})

it.each([[0, '0', '0'], [0.01, '<0.1', '<0.1'], [13.59, '13.6', '13.6']] as const)('formats a reserve and payment share of %s', (value, months, display) => {
  renderWithSnapshot(<StabilityCard />, makeSnapshot({ health: { composite: 50, metrics: {
    emergency_months: { value, zone: 'red' },
    debt_payment_ratio: { value, zone: 'green' },
  } } }))
  expect(screen.getByText(`${months} mo`)).toBeVisible()
  expect(screen.getByText(`${display}% of income`)).toBeVisible()
})

it('a light consumer debt that decides the answer is said to a screen reader too', () => {
  renderWithSnapshot(<StabilityCard />, makeSnapshot({ health: { composite: 90, metrics: { debt_to_asset: { value: 3, zone: 'excellent' }, consumer_debt_months: { value: 1.9, zone: 'green' } } } }))
  expect(question('Do debts weigh on you?')).toHaveTextContent(/1\.9 mo.*1\.9 mo of income/)
})
