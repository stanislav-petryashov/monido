import { Select } from './Select'
import '../../../styles/unit-select.css'

interface UnitSelectProps<T extends string> {
  /** The dropdown's own name ("Currency", "Years or months"): the field's caption names the number */
  label: string
  /** A bare string is its own label (a currency code) */
  options: readonly (T | { value: T; label: string })[]
  value: T
  onChange: (value: T) => void
}

/** The unit of a number, chosen inside the number's own box: what NumberInput and AmountInput take as `unitSelect`. */
export function UnitSelect<T extends string>({ label, options, value, onChange }: UnitSelectProps<T>) {
  return (
    <Select aria-label={label} value={value} onChange={e => onChange(e.target.value as T)}>
      {options.map(o => (typeof o === 'string' ? { value: o, label: o } : o)).map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
    </Select>
  )
}
