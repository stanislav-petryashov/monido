import type { ReactNode } from 'react'
import type { TFunction } from 'i18next'
import { Trans, useTranslation } from 'react-i18next'
import type { FinanceSnapshot } from '../../domain/types'
import { useDisplayCurrency } from '../../lib/currencyState'
import { useDashboard } from '../../lib/dashboardState'
import { fmtMonth, fmtMonthName, fmtMonthRange, fmtNum } from '../../lib/formatters'
import { dataMonth } from '../../lib/snapshotSelectors'
import { useAsOf, useSnapshot } from '../../lib/useFinanceData'
import { Link } from '../ui/Link'
import { MetaList } from '../ui/MetaList'

/** The month the data is for and, linked to data entry, the finished months still to be closed. */
function monthLine(asOf: FinanceSnapshot['asOf'], t: TFunction): ReactNode {
  const closed = dataMonth(asOf)
  if (!closed) return <Link to="/close" className="link-quiet">{t('nav.noData')}</Link>
  const month = fmtMonth(closed)
  const open = asOf.openMonths
  if (open.length === 0) return <Trans i18nKey="nav.dataFor" components={{ lead: <span />, month: <>{month}</> }} />
  const named = open.length === 1 ? fmtMonthName(open[0]) : fmtMonthRange(open)
  return <Trans i18nKey={open.length === 1 ? 'nav.dataForOpen' : 'nav.dataForOpenRange'}
    values={{ month, open: named.charAt(0).toLocaleUpperCase() + named.slice(1) }}
    components={{ close: <Link to="/close" className="link-quiet" /> }} />
}

/**
 * The rate of the shown currency to the dollar. Dollars have no rate to show, not even while it loads (until the snapshot
 * names its currency, the quick view stands in; with neither there is nothing to show); the rate of a currency that has
 * none is simply absent.
 */
function useFxText(): string | null {
  const { t } = useTranslation()
  const { view } = useDisplayCurrency()
  const { rates, ratesLoading } = useDashboard()
  const { data: base } = useSnapshot(s => s.baseCurrency)
  const shown = base ?? view
  if (shown == null || shown === 'USD') return null
  if (ratesLoading) return t('nav.ratesLoading')
  return rates && base ? t('nav.rate', { rate: fmtNum(rates.perUsd, 2), code: base }) : null
}

/**
 * The title row's subtitle: which month the data is for, the months not closed yet and, after a separator, the rate. Nothing until
 * either is known. `dataOnly`: nothing on an empty history either (Overview, whose card already says what to do).
 */
export function Freshness({ dataOnly = false }: { dataOnly?: boolean }) {
  const { t } = useTranslation()
  const asOf = useAsOf()
  const fx = useFxText()
  if (dataOnly && asOf.data && !dataMonth(asOf.data)) return null
  const month = asOf.data ? monthLine(asOf.data, t) : null
  if (!month) return fx
  return <MetaList items={[month, fx]} />
}
