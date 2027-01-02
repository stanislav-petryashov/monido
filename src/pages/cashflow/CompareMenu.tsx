import { useTranslation } from 'react-i18next'
import type { CashflowPeriodView, CompareWith } from '../../domain/cashflowPeriod'
import { RadioMenu } from '../../components/ui/RadioMenu'
import { PHONE, useMedia } from '../../lib/media'
import { periodLabel } from './text'

const C = 'cashflowPage.compare'

/** What the period's figures are compared with; nothing when there is only the usual. A phone has room for the short form beside the month. */
export function CompareMenu({ compare: { vs, options }, onChange }: { compare: CashflowPeriodView['compare']; onChange: (vs: CompareWith) => void }) {
  const { t } = useTranslation()
  const phone = useMedia(PHONE)
  if (options.length < 2) return null
  return <RadioMenu value={vs} onChange={onChange} label={t(`${C}.label`)} triggerText={t(phone ? `${C}.short.${vs}` : `${C}.full.${vs}`)}
    triggerName={phone ? undefined : t(`${C}.full.${vs}`)}
    options={options.map(o => ({ value: o.vs, label: t('common.labelValue', { label: t(`${C}.short.${o.vs}`), value: periodLabel(o.months) }) }))} />
}
