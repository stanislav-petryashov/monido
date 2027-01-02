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
const trigger = () => screen.getByRole('button', { name: /^Compare:/ })
const summary = () => screen.getByRole('region', { name: 'Where the money came from and where it went' })
const expenses = () => screen.getByRole('region', { name: 'Expenses by category' })
const rowNote = (name: string) => within(summary()).getByText(name, { selector: 'dt' }).querySelector('.note')!.textContent

it('compares with the usual until another base is chosen; the address keeps the choice', () => {
  show()
  expect(trigger()).toHaveTextContent('Compare with the usual')
  expect(rowNote('Came in')).toMatch(/^usually /)
  fireEvent.click(trigger())
  expect(screen.getAllByRole('menuitemradio').map(x => x.textContent)).toEqual(['vs usual', 'vs previous: August 2026', 'vs year ago: September 2025'])
  fireEvent.click(screen.getByRole('menuitemradio', { name: /year ago/ }))
  expect(window.location.search).toBe('?vs=year')
  expect(trigger()).toHaveTextContent('Compare with a year ago')
  expect(rowNote('Came in')).toMatch(/^September 2025: \$/)
  expect(rowNote('Went out')).toMatch(/^September 2025: \$/)
  expect(summary()).toHaveTextContent(/of income saved, September 2025: [\d.]+%/)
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
  expect(rowNote('Went out')).toMatch(/^\$[\d,]+ a month on average, April–June 2026: \$[\d,]+ a month$/)
})

it('says when the base has no categories to compare with', () => {
  const since = snapshot.spending.months[0]!.month
  show(`?m=${since}&vs=prev`)
  expect(trigger()).toHaveTextContent('Compare with the previous')
  expect(expenses()).toHaveTextContent(/No categories in .+ to compare with\./)
})

it('a base the period does not have falls back to the usual', () => {
  show('?p=year&vs=year')
  expect(rowNote('Went out')).toMatch(/a month on average(, usually \$[\d,]+)?$/)
})

it('all time has nothing to compare with and no choice', () => {
  show('?p=all&vs=prev')
  expect(screen.queryByRole('button', { name: /^Compare:/ })).toBeNull()
  expect(rowNote('Went out')).toMatch(/^\$[\d,]+ a month on average$/)
})

it('one person is compared with themselves', () => {
  const person = snapshot.members[0]!
  show(`?who=${encodeURIComponent(person)}&vs=prev`)
  const own = snapshot.cashflow.rows.filter(r => r.member === person && r.month === '2026-08').reduce((n, r) => n + r.activeBase! + r.passiveBase!, 0)
  expect(rowNote('Came in')).toBe(`August 2026: $${Math.round(own).toLocaleString('en-US')}`)
})
