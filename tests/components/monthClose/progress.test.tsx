import { render, screen } from '@testing-library/react'
import { CloseProgress } from '../../../src/pages/admin/CloseProgress'

function renderHeader({ empty = false, flows = true, first = false } = {}) {
  render(<CloseProgress month="2032-02" empty={empty} flows={flows} loans={false} first={first} later={[]} />)
}

const START = "Starting balances: enter what is on each account today. They are saved as of February 29, 2032; the next close asks for the exact month-end figures."

it.each([true, false])("first close: says today's figures are fine (flows %s)", flows => {
  renderHeader({ flows, first: true })
  expect(screen.getByText(START)).toBeVisible()
})

it('before the first account: only what to do now', () => {
  renderHeader({ empty: true, first: true })
  expect(screen.getByText('The first time, enter how much money is in the accounts now.')).toBeVisible()
  expect(screen.queryByText(START)).toBeNull()
  expect(screen.queryByText('What counts as income or expenses?')).toBeNull()
})

it('later closes: no starting hint', () => {
  renderHeader()
  expect(screen.queryByText(START)).toBeNull()
})

it('asks about the actual last day', () => {
  renderHeader()
  expect(screen.getByText('How much money was in each account on February 29, 2032?')).toBeVisible()
})

it('explains balances only when the household does not track cash flow', () => {
  renderHeader({ flows: false })
  expect(screen.getByText('How much money was in each account on February 29, 2032?')).toBeVisible()
  expect(screen.getByText('How to enter balances')).toBeVisible()
  expect(screen.queryByText('What counts as income or expenses?')).toBeNull()
})
