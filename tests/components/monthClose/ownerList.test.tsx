import { fireEvent, screen, within } from '@testing-library/react'
import { account, base, renderScreen, stubState } from '../../helpers/monthClose'

it('keeps flows folded under a named owner and edits them without leaving the account', async () => {
  stubState(base)
  renderScreen()
  const owner = await screen.findByRole('region', { name: 'Robin' })
  const row = within(owner).getByText('Quillmark Bank', { selector: '.close-table__account' }).closest('tr')!
  const toggle = within(row).getByRole('button', { expanded: false, name: 'Income and expenses: Quillmark Bank' })
  expect(screen.queryByRole('textbox', { name: 'Expense: Quillmark Bank' })).toBeNull()
  fireEvent.click(toggle)
  const expense = screen.getByRole('textbox', { name: 'Expense: Quillmark Bank' })
  fireEvent.change(expense, { target: { value: '25' } })
  fireEvent.click(toggle)
  fireEvent.click(toggle)
  expect(expense).toHaveValue('25')
})

it('folding the flows of an account with deposits returns the cursor to its button', async () => {
  stubState({ ...base, rows: [{ ...account('Broker'), class: 'broker' }], problems: [] })
  renderScreen()
  const toggle = await screen.findByRole('button', { name: 'Income and expenses: Broker' })
  fireEvent.click(toggle)
  fireEvent.click(screen.getByRole('button', { name: 'Collapse' }))
  expect(toggle).toHaveFocus()
})
