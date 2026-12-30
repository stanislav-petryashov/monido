import { fireEvent, render, screen } from '@testing-library/react'
import { SideSplit } from '../../src/components/ui/SideSplit'

it('keeps what was typed in the list when its summary comes later', () => {
  const page = (side: string | null) => <SideSplit label="Summary" side={side}><input aria-label="Amount" /></SideSplit>
  const { rerender } = render(page(null))
  expect(screen.queryByRole('complementary')).toBeNull()
  fireEvent.change(screen.getByLabelText('Amount'), { target: { value: '42' } })
  rerender(page('75%'))
  expect(screen.getByRole('complementary', { name: 'Summary' })).toHaveTextContent('75%')
  expect(screen.getByLabelText('Amount')).toHaveValue('42')
})
