import { useTranslation } from 'react-i18next'
import '../../styles/admin.css'
import './advisor.css'
import '../../pages/settings/settings-navigation.css'
import { useAuth } from '../../lib/authState'
import { SettingsSection } from '../../pages/admin/ui/SettingsSection'
import { ClaudeConnection } from './ClaudeConnection'

/** Settings → Connect Claude: connecting one's own Claude to this server, who is connected, and disconnecting. */
export function ClaudeSettingsPage() {
  const { t } = useTranslation()
  const { mode, me } = useAuth()
  return (
    <div className="general-settings claude-settings">
      <SettingsSection title={t('modules.advisor.connect.title')}>
        <ClaudeConnection key={`${mode}:${me?.name}`} />
      </SettingsSection>
    </div>
  )
}
