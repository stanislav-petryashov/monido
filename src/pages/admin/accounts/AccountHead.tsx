import { useTranslation } from 'react-i18next'
import { RowMenu, type MenuItem } from '../ui/RowMenu'

interface AccountHeadProps {
  name: string
  /** «Edit <month>»: the screen's main action; null — none (no rights, or no row in that month) */
  correct: { label: string; onClick: () => void } | null
  /** The «···» menu: the chart's period, settings, close, delete; empty — no menu */
  menu: MenuItem[]
}

/** The account's detail head: the name and the actions. */
export function AccountHead({ name, correct, menu }: AccountHeadProps) {
  const { t } = useTranslation()
  return (
    <div className="acc-head">
      <h2 className="panel-title">{name}</h2>
      {(correct || menu.length > 0) && (
        <div className="acc-head__actions">
          {correct && <button type="button" className="btn btn--ghost" onClick={correct.onClick}>{correct.label}</button>}
          {menu.length > 0 && <RowMenu label={name} ariaLabel={t('data.accounts.menu')} items={menu} />}
        </div>
      )}
    </div>
  )
}
