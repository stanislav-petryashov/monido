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

/** The property owner: a member from the list, required (`submitted` shows the error); an owner no longer in the list is still shown. */
export function OwnerField({ value, members, submitted, onChange }: { value: string; members: string[]; submitted: boolean; onChange: (member: string) => void }) {
  const { t } = useTranslation()
  const options = withCurrent(value, members)
  const missing = submitted && !value
  return (
    <Field label={t('data.field.owner')} group={isOptionGroup(options.length)} error={missing ? t(members.length ? 'data.accounts.memberRequired' : 'data.accounts.memberMissing') : undefined}>
      <OptionPicker aria-invalid={missing || undefined} options={options.map(m => ({ value: m, label: m }))} value={value} onChange={onChange} />
    </Field>
  )
}
