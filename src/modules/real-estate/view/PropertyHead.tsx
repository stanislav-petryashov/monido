import { useTranslation } from 'react-i18next'
import { RowMenu, type MenuItem } from '../../../pages/admin/ui/RowMenu'

interface PropertyHeadProps {
  name: string
  /** «Enter the <year> valuation»: the screen's one primary, quiet while an editor is open; null — none (a viewer) */
  enter: { label: string; quiet: boolean; onClick: () => void } | null
  /** The «···» menu; empty — none (a viewer) */
  menu: MenuItem[]
}

/** The property's head: the name and the actions. */
export function PropertyHead({ name, enter, menu }: PropertyHeadProps) {
  const { t } = useTranslation()
  return (
    <div className="acc-head">
      <h2 className="panel-title">{name}</h2>
      {(enter || menu.length > 0) && (
        <div className="acc-head__actions">
          {enter && <button type="button" className={enter.quiet ? 'btn btn--ghost' : 'btn btn--primary'} onClick={enter.onClick}>{enter.label}</button>}
          {menu.length > 0 && <RowMenu label={name} ariaLabel={t('modules.real_estate.menu')} items={menu} />}
        </div>
      )}
    </div>
  )
}
