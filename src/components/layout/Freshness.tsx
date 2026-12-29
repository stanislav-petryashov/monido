import type { ReactNode } from 'react'
import type { TFunction } from 'i18next'
import { Trans, useTranslation } from 'react-i18next'
import type { FinanceSnapshot } from '../../domain/types'
import { capitalize, fmtMonth, fmtMonthName, fmtMonthRange, fmtNum, fmtDayNumeric } from '../../lib/formatters'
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
    values={{ month, open: capitalize(named) }}
    components={{ close: <Link to="/close" className="link-quiet" /> }} />
}

/** The rate of the shown currency to the dollar that net worth is counted at, with its day, while a second currency takes part in the figures; null in dollars, before the snapshot and for a currency without a rate. */
function useFxText(): string | null {
  const { t } = useTranslation()
  const { data } = useSnapshot(s => s.severalCurrencies && s.capitalRate ? { ...s.capitalRate, code: s.baseCurrency } : null)
  return data ? t('nav.rate', { rate: fmtNum(data.perUsd, data.perUsd < 1 ? 2 - Math.floor(Math.log10(data.perUsd)) : 2), code: data.code, date: fmtDayNumeric(data.date) }) : null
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
