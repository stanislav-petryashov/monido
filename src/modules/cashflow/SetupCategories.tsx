import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { spendingQuery, useStandardCategories } from './spendingWrites'

/** The offer of the standard categories in the last setup step (the module's `setupOffer`); nothing once the family has all of them. */
export function SetupCategories() {
  const { t } = useTranslation()
  const data = useQuery(spendingQuery).data
  const { missing, addStandard, adding } = useStandardCategories(data?.categories ?? [])
  if (!data || missing.length === 0) return null
  return (
    <div>
      <p className="note note--help mb-2">{t('data.setup.categoriesHint')}</p>
      <button type="button" className="btn btn--ghost" disabled={adding} onClick={() => void addStandard()}>{t('modules.cashflow.spending.categories.addStandard')}</button>
    </div>
  )
}
