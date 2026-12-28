import { fireEvent, render, screen } from '@testing-library/react'
import { CloseProgress } from '../../../src/pages/admin/CloseProgress'
import { closeColumns, rowFilled } from '../../../src/pages/admin/closeRows'
import type { DraftRow } from '../../../src/domain/monthClose'
import { account } from '../../helpers/monthClose'

function renderHeader(rows: DraftRow[], flows = true, onJump?: (key: string) => void, first = false) {
  render(<CloseProgress rows={rows} filledOf={r => rowFilled(r, closeColumns(flows))} month="2032-02" flows={flows} loans={false} first={first} onJump={onJump} />)
}

const START = "Starting balances: enter what is on each account today. They are saved as of February 29, 2032; the next close asks for the exact month-end figures."

it.each([true, false])("first close: says today's figures are fine (flows %s)", flows => {
  renderHeader([account('Cash')], flows, undefined, true)
  expect(screen.getByText(START)).toBeVisible()
})

it('before the first account: only what to do now', () => {
  renderHeader([], true, undefined, true)
  expect(screen.getByText('The first time, enter how much money is in the accounts now.')).toBeVisible()
  expect(screen.queryByText(START)).toBeNull()
  expect(screen.queryByText('What counts as income or expenses?')).toBeNull()
})

it('later closes: no starting hint', () => {
  renderHeader([account('Cash')])
  expect(screen.queryByText(START)).toBeNull()
})

it('names the closing period and its actual last day without repeating the action bar count', () => {
  renderHeader([account('Cash')])
  expect(screen.getByRole('heading', { name: 'Close February' })).toBeVisible()
  expect(screen.getByText('How much money was in each account on February 29, 2032?')).toBeVisible()
  expect(screen.queryByText('Show all missing accounts')).toBeNull()
  expect(screen.queryByText(/accounts filled/)).toBeNull()
})

it('explains balances only when the household does not track cash flow', () => {
  renderHeader([account('Cash')], false)
  expect(screen.getByText('How much money was in each account on February 29, 2032?')).toBeVisible()
  expect(screen.getByText('How to enter balances')).toBeVisible()
  expect(screen.queryByText('What counts as income or expenses?')).toBeNull()
})

it('offers a jump to each outstanding account in a long list', () => {
  const rows = Array.from({ length: 156 }, (_, i) => ({ ...account(`Account ${i}`), balance: i < 153 ? 0 : null }))
  const jump = vi.fn()
  renderHeader(rows, false, jump)
  fireEvent.click(screen.getByText('Show all missing accounts'))
  expect(screen.queryByRole('button', { name: 'Account 152' })).toBeNull()
  fireEvent.click(screen.getByRole('button', { name: 'Account 155' }))
  expect(jump).toHaveBeenCalledWith(JSON.stringify(['Account 155', 'Robin']))
})

it('keeps the missing account list readable for a viewer', () => {
  renderHeader(Array.from({ length: 13 }, (_, i) => account(`Account ${i}`)))
  fireEvent.click(screen.getByText('Show all missing accounts'))
  expect(screen.getByText('Account 12')).toBeVisible()
  expect(screen.queryByRole('button', { name: 'Account 12' })).toBeNull()
})
