import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { readCss } from '../helpers/css'
import { AmountInput } from '../../src/pages/admin/ui/AmountInput'
import { UnitSelect } from '../../src/pages/admin/ui/UnitSelect'
import { Field } from '../../src/pages/admin/ui/Field'

it('keeps the input, draft and focus when an error appears or clears', () => {
  const form = (error?: string) => <Field label="Name" error={error}><input defaultValue="Draft" aria-invalid={!!error || undefined} /></Field>
  const { rerender } = render(form())
  const input = screen.getByRole('textbox', { name: 'Name' })
  input.focus()
  rerender(form('Name already exists'))
  expect(screen.getByRole('textbox')).toBe(input)
  expect(input).toHaveFocus()
  expect(input).toHaveValue('Draft')
  expect(input).toHaveAccessibleDescription('Name already exists')
  expect(screen.getByRole('alert')).toHaveTextContent('Name already exists')
  rerender(form())
  expect(screen.getByRole('textbox')).toBe(input)
  expect(input).toHaveFocus()
  expect(input).not.toHaveAttribute('aria-describedby')
})

it('preserves the control description alongside the field hint', () => {
  render(<><p id="existing">Existing message</p><Field label="Amount" hint="In dollars"><input aria-describedby="existing" /></Field></>)
  expect(screen.getByRole('textbox')).toHaveAccessibleDescription('In dollars Existing message')
})

it('keeps group captions outside radio options and above them', () => {
  render(<Field label="Currency" group><div role="radiogroup"><input type="radio" aria-label="USD" /></div></Field>)
  expect(screen.getByRole('radiogroup')).toHaveAccessibleName('Currency')
  expect(screen.getByRole('radio').closest('label')).toBeNull()
  expect(document.querySelector('.field--inset')).toBeNull()
})

describe('the caption inside the field', () => {
  it('gives every input a blank placeholder, so the stylesheet tells an empty field from a filled one', () => {
    render(<>
      <Field label="Name"><input className="admin-input" defaultValue="" /></Field>
      <Field label="Date"><input className="admin-input" placeholder="DD.MM.YYYY" defaultValue="" /></Field>
      <Field label="Amount"><AmountInput label="Amount" value="" onChange={() => {}} /></Field>
    </>)
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveAttribute('placeholder', ' ')
    expect(screen.getByRole('textbox', { name: 'Date' })).toHaveAttribute('placeholder', 'DD.MM.YYYY')
    expect(screen.getByRole('textbox', { name: 'Amount' })).toHaveAttribute('placeholder', ' ')
    expect(screen.getByRole('textbox', { name: 'Name' }).closest('label')).toHaveClass('field--inset')
  })

  it('rests in the value\'s place only while the input is empty and out of focus, and stays still on request', () => {
    const css = readCss('src/styles/controls.css')
    // empty → :placeholder-shown; focused → :not(:focus) fails; filled → no placeholder shown: the caption is up
    expect(css).toMatch(/\.field--inset:has\(input\.admin-input:placeholder-shown:not\(:focus\)\)[^{]*> \.field__label\s*\{[^}]*transform:/)
    // a format sample shows only once the caption is up
    expect(css).toMatch(/\.field--inset input\.admin-input:not\(:focus\)::placeholder\s*\{[^}]*color:\s*transparent/)
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{[^}]*\.field--inset[^{]*\{[^}]*transition:\s*none/)
  })

  it('a hidden group caption still names the group', () => {
    render(<Field label="Type" group hideLabel><div role="radiogroup"><input type="radio" className="x" aria-label="Mortgage" /></div></Field>)
    expect(screen.getByRole('radiogroup')).toHaveAccessibleName('Type')
    expect(screen.getByText('Type')).toHaveClass('sr-only')
  })
})

describe('a number with its unit in one box', () => {
  function Harness() {
    const [currency, setCurrency] = useState('USD')
    return (
      <Field label="Loan amount">
        <AmountInput label="Loan amount" unit={currency} value="1200" onChange={() => {}}
          unitSelect={<UnitSelect label="Currency" options={[{ value: 'USD', label: 'USD' }, { value: 'EUR', label: 'EUR' }]} value={currency} onChange={setCurrency} />} />
      </Field>
    )
  }

  it('names the number by the caption with its unit and the dropdown by its own label; the unit is not drawn twice', () => {
    render(<Harness />)
    const amount = screen.getByRole('textbox', { name: 'Loan amount (USD)' })
    const unit = screen.getByRole('combobox', { name: 'Currency' })
    expect(amount.closest('.input-compound')).toBe(unit.closest('.input-compound'))
    expect(document.querySelector('.input-unit__suffix')).toBeNull()
    fireEvent.change(unit, { target: { value: 'EUR' } })
    expect(screen.getByRole('textbox', { name: 'Loan amount (EUR)' })).toBe(amount)
  })

  it('keeps a stored unit that is no longer offered as the chosen one', () => {
    render(<UnitSelect label="Currency" options={['USD']} value="EUR" onChange={() => {}} />)
    expect(screen.getByRole('combobox', { name: 'Currency' })).toHaveValue('EUR')
    expect(screen.getAllByRole('option').map(o => o.textContent)).toEqual(['EUR', 'USD'])
  })
})
