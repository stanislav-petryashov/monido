import { useTranslation } from 'react-i18next'
import { withCurrent } from '../../../pages/admin/shared'
import { UnitSelect } from '../../../pages/admin/ui/UnitSelect'
import { Field } from '../../../pages/admin/ui/Field'
import { OptionPicker } from '../../../pages/admin/ui/OptionPicker'
import { isOptionGroup } from '../../../pages/admin/ui/optionGroup'

/** An amount's currency inside the amount's box (AmountInput's `unitSelect`); one no longer in the list is still shown. */
export function CurrencyUnit({ label, value, currencies, onChange }: { label: string; value: string; currencies: string[]; onChange: (code: string) => void }) {
  return <UnitSelect label={label} options={withCurrent(value, currencies)} value={value} onChange={onChange} />
}

/** The property owner: a member from the list or none (''); an owner no longer in the list is still shown. */
export function OwnerField({ value, members, onChange }: { value: string; members: string[]; onChange: (member: string) => void }) {
  const { t } = useTranslation()
  const options = withCurrent(value, members)
  return (
    <Field label={t('data.field.owner')} group={isOptionGroup(options.length + 1)}>
      <OptionPicker options={[...options.map(m => ({ value: m, label: m })), { value: '', label: t('modules.real_estate.noOwner') }]} value={value} onChange={onChange} />
    </Field>
  )
}
