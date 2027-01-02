import { useTranslation } from 'react-i18next'
import { capitalize, fmtMonth, fmtMonthName, fmtMonthRange, fmtNum, fmtDayNumeric } from '../../lib/formatters'
import { dataMonth } from '../../lib/snapshotSelectors'
import { useAsOf, useSnapshot } from '../../lib/useFinanceData'
import { Link } from '../ui/Link'
import { MetaList } from '../ui/MetaList'

/** The rate of the shown currency to the dollar that net worth is counted at, with its day, while a second currency takes part in the figures; null in dollars, before the snapshot and for a currency without a rate. */
function useFxText(): string | null {
  const { t } = useTranslation()
  const { data } = useSnapshot(s => s.severalCurrencies && s.capitalRate ? { ...s.capitalRate, code: s.baseCurrency } : null)
  return data ? t('nav.rate', { rate: fmtNum(data.perUsd, data.perUsd < 1 ? 2 - Math.floor(Math.log10(data.perUsd)) : 2), code: data.code, date: fmtDayNumeric(data.date) }) : null
}

interface FreshnessProps {
  /** Overview: the months still to be closed beside the month, and nothing on an empty history, where its card says what to do */
  overview?: boolean
  rate?: boolean
}

/** The title row's subtitle: which month the data is for. The open months and the rate only where the menu or the figures need them. */
export function Freshness({ overview = false, rate = overview }: FreshnessProps) {
  const { t } = useTranslation()
  const asOf = useAsOf().data
  const fx = useFxText()
  const closed = asOf && dataMonth(asOf)
  if (asOf && !closed) return overview ? null : <Link to="/close" className="link-quiet">{t('nav.noData')}</Link>
  const open = overview && asOf?.openMonths.length ? asOf.openMonths : null
  const items = [
    closed && fmtMonth(closed),
    open && <Link to="/close" className="link-quiet">{t(open.length === 1 ? 'nav.open' : 'nav.openRange', { open: capitalize(open.length === 1 ? fmtMonthName(open[0]) : fmtMonthRange(open)) })}</Link>,
    rate && fx,
  ].filter(Boolean)
  return items.length > 0 ? <MetaList items={items} /> : null
}
