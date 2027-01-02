import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../../lib/authState'
import { useCan } from '../../lib/rights'
import { monthCloseQuery } from '../admin/adminQuery'
import { SettingsSection } from '../admin/ui/SettingsSection'

/** Settings → Data → "Load bank statements": opens the three steps in place of the page. Absent in the demo, without the edit right and while the family does not track income and expenses. */
export function StatementsBlock({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation()
  const available = useAuth().mode !== 'demo'
  const canEdit = useCan('edit')
  const flows = useQuery({ ...monthCloseQuery, enabled: available && canEdit }).data?.flows
  if (!available || !canEdit || !flows) return null
  return (
    <SettingsSection title={t('data.statements.section')} description={t('data.statements.lead')}>
      <div className="form-actions form-actions--start"><button type="button" className="btn btn--ghost" onClick={onOpen}>{t('data.statements.title')}</button></div>
    </SettingsSection>
  )
}
