import { useTranslation } from 'react-i18next'
import { Link } from '../../components/ui/Link'
import { setQueryParams } from '../../lib/queryAddress'

/** No goals yet: what a goal is and what the page will show, «Add goal» for someone who may edit, and «Ask the Advisor» where it is */
export function EmptyGoals({ canEdit, ask }: { canEdit: boolean; ask: boolean }) {
  const { t } = useTranslation()
  return (
    <section className="card empty empty--block">
      <h2 className="empty__title">{t('goalsPage.empty.title')}</h2>
      <p>{t('goalsPage.empty.text')}</p>
      <p>{t('goalsPage.empty.fire')}</p>
      {(canEdit || ask) && (
        <div className="empty__acts">
          {canEdit && (
            <button type="button" className="btn btn--primary" onClick={() => setQueryParams({ new: '1' })}>
              {t('goalsPage.add')}
            </button>
          )}
          {ask && <Link to="/advisor/ask" className="btn btn--quiet">{t('goalsPage.askAdvisor')}</Link>}
        </div>
      )}
    </section>
  )
}
