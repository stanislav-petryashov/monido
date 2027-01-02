import { fireEvent, screen, within } from '@testing-library/react'
import { CashFlow } from '../../../src/pages/CashFlow'
import { demoFamilyData } from '../../helpers/demoFamily'
import { renderWithSnapshot, stubSnapshotFetch } from '../../helpers/render'

const { snapshot } = await demoFamilyData()
beforeEach(() => { stubSnapshotFetch(); window.history.replaceState({}, '', '/cashflow') })
afterEach(() => window.history.replaceState({}, '', '/'))

const show = (search = '') => {
  window.history.replaceState({}, '', `/cashflow${search}`)
  renderWithSnapshot(<CashFlow />, snapshot)
}
const trigger = () => screen.getByRole('button', { name: /^Compare with/ })
const summary = () => screen.getByRole('region', { name: 'Where the money came from and where it went' })
const expenses = () => screen.getByRole('region', { name: 'Expenses by category' })
const bar = (name: string) => within(summary()).getByRole('progressbar', { name })
const spoken = (name: string) => bar(name).getAttribute('aria-valuetext')

it('compares with the usual until another base is chosen; the address keeps the choice', () => {
  show()
  expect(trigger()).toHaveTextContent('Compare with the usual')
  expect(spoken('Came in')).toMatch(/, usually \$[\d,]+$/)
  fireEvent.click(trigger())
  expect(screen.getAllByRole('menuitemradio').map(x => x.textContent)).toEqual(['vs usual: March–August 2026', 'vs previous: August 2026', 'vs year ago: September 2025'])
  fireEvent.click(screen.getByRole('menuitemradio', { name: /year ago/ }))
  expect(window.location.search).toBe('?vs=year')
  expect(trigger()).toHaveTextContent('Compare with a year ago')
  expect(spoken('Came in')).toMatch(/, September 2025: \$[\d,]+$/)
  expect(spoken('Went out')).toMatch(/, September 2025: \$[\d,]+$/)
  expect(spoken('of income saved')).toMatch(/^[\d.]+%, September 2025: [\d.]+%$/)
  expect(summary()).not.toHaveTextContent(/usual/i)
})

it('the categories are compared with the same base', () => {
  show('?vs=prev')
  expect(expenses()).toHaveTextContent('compared with August 2026')
  expect(expenses()).not.toHaveTextContent(/usual/i)
  fireEvent.click(within(expenses()).getAllByRole('button', { expanded: false })[1]!)
  expect(expenses()).toHaveTextContent(/August 2026: \$[\d,]+\./)
  expect(expenses()).not.toHaveTextContent(/usual/i)
})

it('a longer period compares the average months', () => {
  show('?p=quarter&vs=prev')
  expect(spoken('Went out')).toMatch(/^\$[\d,]+ a month, April–June 2026: \$[\d,]+$/)
})

it('says when the base has no categories to compare with', () => {
  const since = snapshot.spending.months[0]!.month
  show(`?m=${since}&vs=prev`)
  expect(trigger()).toHaveTextContent('Compare with the previous')
  expect(expenses()).toHaveTextContent(/Too few months with categories in .+ to compare with\./)
})

it('a base the period does not have falls back to the usual', () => {
  show('?p=year&vs=year')
  expect(spoken('Went out')).toMatch(/a month(, usually \$[\d,]+)?$/)
})

it('all time has nothing to compare with and no choice', () => {
  show('?p=all&vs=prev')
  expect(screen.queryByRole('button', { name: /^Compare with/ })).toBeNull()
  expect(spoken('Went out')).toMatch(/^\$[\d,]+ a month$/)
  expect(bar('Went out').parentElement!.querySelector('.bar-tick')).toBeNull()
})

it('one person is compared with themselves', () => {
  const person = snapshot.members[0]!
  show(`?who=${encodeURIComponent(person)}&vs=prev`)
  const own = snapshot.cashflow.rows.filter(r => r.member === person && r.month === '2026-08').reduce((n, r) => n + r.activeBase! + r.passiveBase!, 0)
  expect(spoken('Came in')).toMatch(new RegExp(`, August 2026: \\$${Math.round(own).toLocaleString('en-US')}$`))
})

it('categories compared with fewer months than the rest say how many', () => {
  const short = { ...snapshot, spending: { ...snapshot.spending, months: snapshot.spending.months.filter(m => m.month >= '2026-07') } }
  renderWithSnapshot(<CashFlow />, short)
  expect(expenses()).toHaveTextContent('difference from the usual: 2 mo before September')
})

it('categories that start inside the base name the months they are compared with', () => {
  window.history.replaceState({}, '', '/cashflow?p=quarter&vs=prev')
  renderWithSnapshot(<CashFlow />, { ...snapshot, spending: { ...snapshot.spending, months: snapshot.spending.months.filter(m => m.month >= '2026-05') } })
  expect(expenses()).toHaveTextContent('compared with May–June 2026, per month')
  expect(spoken('Went out')).toMatch(/April–June 2026/)
})
