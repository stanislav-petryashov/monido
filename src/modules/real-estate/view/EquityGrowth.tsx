import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { FactList } from '../../../components/cards/FactList'
import type { EquityStep } from '../../../domain/realEstate'
import { fmtDayNumeric } from '../../../lib/formatters'
import { useMoney } from '../../../lib/privacy'
import { useSignedMoney } from './money'

interface EquityGrowthProps {
  /** equitySteps of the property: the start, the steps, the end; at least one step is not zero */
  steps: EquityStep[]
  currency: string
  /** Every linked loan is a mortgage: named so */
  mortgage: boolean
}

/** «How the equity grew» as an addition: the equity at purchase, what was borrowed later, the value's change, the repaid principal, the equity now. */
export function EquityGrowth({ steps, currency, mortgage }: EquityGrowthProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const signedMoney = useSignedMoney()
  const titleId = useId()
  const several = steps.filter(s => s.kind === 'repaid').length > 1
  const rows = steps.filter(s => s.kind === 'start' || s.kind === 'end' || s.amount !== 0).map((s, i) => {
    const key = `${s.kind}-${i}`
    switch (s.kind) {
      case 'start': return { key, label: t('modules.real_estate.grew.start', { date: fmtDayNumeric(s.date) }), note: s.noLoan && t('modules.real_estate.grew.startNoLoan'), value: money(s.amount, currency) }
      case 'borrowed': return { key, label: t('modules.real_estate.grew.borrowed', { date: fmtDayNumeric(s.date) }), value: signedMoney(s.amount, currency) }
      case 'value': return { key, label: t(s.amount > 0 ? 'modules.real_estate.grew.up' : 'modules.real_estate.grew.down'), value: signedMoney(s.amount, currency) }
      case 'repaid': return { key, label: several ? t('modules.real_estate.grew.repaidLoan', { loan: s.loan }) : t('modules.real_estate.grew.repaid', { context: mortgage ? 'mortgage' : undefined }), value: signedMoney(s.amount, currency) }
      case 'end': return { key, label: t('modules.real_estate.grew.now'), value: money(s.amount, currency), total: true }
    }
  })
  return (
    <section className="admin-panel" aria-labelledby={titleId}>
      <div className="panel-head"><h2 className="panel-title" id={titleId}>{t('modules.real_estate.grew.title')}</h2></div>
      <FactList rows={rows} />
    </section>
  )
}
