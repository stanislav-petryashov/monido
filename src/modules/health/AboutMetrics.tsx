import { useTranslation } from 'react-i18next'
import { Disclosure } from '../../components/ui/Disclosure'
import { Link } from '../../components/ui/Link'
import { HEALTH_KEYS } from '../../domain/health'
import type { FinanceSnapshot } from '../../domain/types'
import { fmtMonth } from '../../lib/formatters'
import '../../styles/finance.css'

/** What each metric means, the months the figures are of, and the pages behind them; folded */
export function AboutMetrics({ snapshot }: { snapshot: FinanceSnapshot }) {
  const { t } = useTranslation()
  const { capitalDate, closedMonth } = snapshot.asOf
  return <Disclosure variant="inline" title={t('modules.health.about.title')}>
    <dl className="metric-meanings">{HEALTH_KEYS.map(key => <div key={key}><dt>{t(`metrics.${key}.title`)}</dt><dd>{t(`metrics.${key}.meaning`)}</dd></div>)}</dl>
    <p className="note note--help">{t('modules.health.about.norms')}</p>
    <p className="note note--help">{t('modules.health.about.months', { capital: capitalDate ? fmtMonth(capitalDate.slice(0, 7)) : '—', flow: closedMonth ? fmtMonth(closedMonth) : '—' })}</p>
    <div className="financial-links">
      <Link className="link-accent" to="/available-money">{t('financialQuestions.reserveLink')}</Link>
      {snapshot.trackFlows && snapshot.cashflow.rows.length > 0 && <Link className="link-accent" to="/cashflow#forecast">{t('modules.health.about.forecast')}</Link>}
    </div>
  </Disclosure>
}
