import { ownerName } from '../../../lib/ownerName'
import { useTranslation } from 'react-i18next'
import { withCurrent } from '../shared'
import { Field } from './Field'
import { OptionPicker } from './OptionPicker'
import { isOptionGroup } from './optionGroup'

/** The owner of an account, a property or a loan: a member from the list, required (`submitted` shows the error); an owner no longer in the list is still shown. */
export function OwnerField({ value, members, submitted, onChange }: { value: string; members: string[]; submitted: boolean; onChange: (member: string) => void }) {
  const { t } = useTranslation()
  const options = withCurrent(value, members)
  const missing = submitted && !value
  return (
    <Field label={t('data.field.owner')} group={isOptionGroup(options.length)} error={missing ? t(members.length ? 'data.accounts.memberRequired' : 'data.accounts.memberMissing') : undefined}>
      <OptionPicker aria-invalid={missing || undefined} options={options.map(m => ({ value: m, label: ownerName(m) }))} value={value} onChange={onChange} />
    </Field>
  )
}
