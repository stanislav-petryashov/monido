import { ownerName } from '../../lib/ownerName'
import { useTranslation } from 'react-i18next'
import { accountKey } from '../../domain/accounts'
import type { FinanceSnapshot } from '../../domain/types'
import { Avatar } from '../../components/ui/Avatar'
import { Card } from '../../components/ui/Card'
import { Link } from '../../components/ui/Link'
import { MetaList } from '../../components/ui/MetaList'
import { monthPhrase } from '../../i18n/dates'
import { assetRecordPaths } from '../../lib/assetRecords'
import { fmtDay } from '../../lib/formatters'
import { useMoney } from '../../lib/privacy'
import { holdingHref } from '../../lib/recordLink'
import { rowIcon } from './rowIcons'

/** The next payment of every loan being repaid, the nearest first, with the month of its last one */
export function NextPayments({ snapshot, owner }: { snapshot: FinanceSnapshot; owner: string | null }) {
  const { t } = useTranslation()
  const money = useMoney()
  const loans = snapshot.openLoans.filter(l => owner === null || l.member === owner)
    .sort((a, b) => (a.next?.date ?? '9').localeCompare(b.next?.date ?? '9'))
  if (!loans.length) return null
  const paths = assetRecordPaths()
  return <Card className="card--p">
    <h2 className="panel-title">{t('pages.overview.payments.title')}</h2>
    <ul className="row-list">{loans.map(l => {
      const href = holdingHref(paths, { kind: 'loan', name: l.name, member: l.member })
      const type = snapshot.capital?.loans.find(c => c.name === l.name && c.member === l.member)?.type ?? ''
      return <li key={accountKey(l.name, l.member)} className="row-list__row">
        {l.next && <time className="row-list__date" dateTime={l.next.date}>{fmtDay(l.next.date)}</time>}
        <Avatar icon={rowIcon(type)} color="primary" size="md" />
        <div className="row-list__text">
          <strong>{href ? <Link to={href} className="link-quiet">{l.name}</Link> : l.name}</strong>
          <span className="note"><MetaList items={[owner === null && ownerName(l.member), monthPhrase(t, 'untilMonth', l.ends)]} /></span>
        </div>
        {l.next && <span className="row-list__value">{money(l.next.payment, l.currency)}</span>}
      </li>
    })}</ul>
  </Card>
}
