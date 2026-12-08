import { useTranslation } from 'react-i18next'
import { DATE_FORMATS, formatDateParts, type DateFormat } from '../../../domain/dateFormat'
import { Field } from './Field'
import { Select } from './Select'

/** readOnly: the stored format as text, for a member who cannot change it. */
export function DateFormatField({ value, disabled, readOnly, onChange }: { value: DateFormat; disabled?: boolean; readOnly?: boolean; onChange: (value: DateFormat) => void }) {
  const { t } = useTranslation()
  const today = new Date()
  const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  if (readOnly) return <p>{t('common.labelValue', { label: t('data.params.dateFormat'), value: formatDateParts(iso, value) })}</p>
  return <>
    <Field variant="inset" label={t('data.params.dateFormat')}>
      <Select value={value} disabled={disabled} onChange={event => onChange(event.target.value as DateFormat)}>
        {DATE_FORMATS.map(format => <option key={format} value={format}>{formatDateParts(iso, format)}</option>)}
      </Select>
    </Field>
  </>
}
