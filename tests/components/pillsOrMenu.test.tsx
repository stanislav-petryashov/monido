import { fireEvent, render, screen, within } from '@testing-library/react'
import { PillsOrMenu } from '../../src/components/ui/PillsOrMenu'
import { stubPhone } from '../helpers/render'

const show = (active: string | null = 'Robin') => {
  const onSelect = vi.fn()
  render(<PillsOrMenu ariaLabel="Whose" items={[null, 'Robin', 'Noa']} active={active} onSelect={onSelect} text={m => m ?? 'Whole family'} />)
  return onSelect
}

describe('PillsOrMenu', () => {
  it('a wide screen shows every choice as a pill', () => {
    show()
    expect(within(screen.getByRole('group', { name: 'Whose' })).getAllByRole('button').map(b => b.textContent)).toEqual(['Whole family', 'Robin', 'Noa'])
  })

  it('a phone shows one button that names the choice and opens the menu on it', () => {
    stubPhone()
    const onSelect = show()
    const button = screen.getByRole('button', { name: 'Whose: Robin' })
    expect(screen.queryByRole('group')).toBeNull()
    fireEvent.click(button)
    expect(screen.getByRole('menuitemradio', { name: 'Robin' })).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' })
    expect(screen.getByRole('menuitemradio', { name: 'Whole family' })).toHaveFocus()
    fireEvent.click(document.activeElement!)
    expect(onSelect).toHaveBeenCalledWith(null)
    expect(screen.queryByRole('menu')).toBeNull()
    expect(button).toHaveFocus()
  })

  it('the family choice is checked in the menu, and Escape closes it', () => {
    stubPhone()
    show(null)
    fireEvent.click(screen.getByRole('button', { name: 'Whose: Whole family' }))
    expect(screen.getByRole('menuitemradio', { name: 'Whole family' })).toBeChecked()
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
  })
})
