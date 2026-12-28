import { withCurrent } from '../../../pages/admin/shared'
import { UnitSelect } from '../../../pages/admin/ui/UnitSelect'

/** An amount's currency inside the amount's box (AmountInput's `unitSelect`); one no longer in the list is still shown. */
export function CurrencyUnit({ label, value, currencies, onChange }: { label: string; value: string; currencies: string[]; onChange: (code: string) => void }) {
  return <UnitSelect label={label} options={withCurrent(value, currencies)} value={value} onChange={onChange} />
}
