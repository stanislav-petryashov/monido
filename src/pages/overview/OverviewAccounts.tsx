import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { accountKey } from '../../domain/accounts'
import { assetChanges, currentHoldings } from '../../domain/assetChanges'
import { monthOf, shiftMonth } from '../../domain/dates'
import type { FinanceSnapshot, OpenLoan } from '../../domain/types'
import { capitalPresetRange, type CapitalHistoryPreset } from '../../lib/capitalHistory'
import { Link } from '../../components/ui/Link'
import { assetRecordPaths } from '../../lib/assetRecords'
import { useDashboard } from '../../lib/dashboardState'
import { EntryTable } from '../admin/ui/EntryTable'
import { fmtDay, fmtMonth, fmtMonthName } from '../../lib/formatters'
import { signed } from '../../lib/pageHelpers'
import { holdingHref } from '../../lib/recordLink'
import { PRIVACY_MASK, useMoney, usePrivacy } from '../../lib/privacy'
import '../../styles/overview-ledger.css'

interface LedgerRow {
  name: string
  member: string
  balance: number | null
  delta: number | null
}

function accountRows(snapshot: FinanceSnapshot): LedgerRow[] {
  if (!snapshot.capital) return []
  const holdings = assetChanges(snapshot, 'month')?.holdings ?? currentHoldings(snapshot.capital, snapshot)
  return holdings.filter(h => h.kind === 'account').map(h => ({
    name: h.name, member: h.member, balance: h.valueKnown ? h.valueBase : null, delta: h.changeKnown ? h.change : null,
  }))
}

function BalanceTrend({ months, values }: { months: string[]; values: (number | null)[] }) {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const { hidden } = usePrivacy()
  if (hidden) return <span>{PRIVACY_MASK}</span>
  const known = values.flatMap((value, index) => value === null ? [] : [{ value, index }])
  const first = known.at(0), last = known.at(-1)
  if (known.length < 2 || !first || !last) return <span className="ledger-muted">{t('pages.overview.ledger.shortHistory')}</span>
  const low = Math.min(...known.map(p => p.value)), high = Math.max(...known.map(p => p.value))
  const coords = known.map(({ index, value }) => ({
    index, x: 2 + 92 * index / (months.length - 1), y: high === low ? 14 : 26 - (value - low) / (high - low) * 24,
  }))
  const path = coords.map(({ x, y, index }, i) => (coords[i - 1]?.index === index - 1 ? 'L' : 'M') + x + ',' + y).join(' ')
  const label = t('pages.overview.ledger.trendRange', {
    from: fmtMonth(months[first.index]), start: fmt(first.value), to: fmtMonth(months[last.index]), end: fmt(last.value),
  })
  return <svg viewBox="0 0 96 28" role="img" aria-label={label}>
    <title>{label}</title>
    <path d={path} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    {coords.filter(({ index }) => values[index - 1] == null && values[index + 1] == null)
      .map(p => <circle key={p.index} cx={p.x} cy={p.y} r="2" fill="currentColor" />)}
  </svg>
}

/** The loans being repaid: the nearest payment and when each ends. What is owed on each is on the Loans page, a click away */
function LoanEnds({ loans, owner }: { loans: OpenLoan[]; owner: string | null }) {
  const { t } = useTranslation()
  const money = useMoney()
  const next = loans.flatMap(l => (l.next ? [{ ...l.next, loan: l }] : [])).sort((a, b) => a.date.localeCompare(b.date))[0]
  const paths = assetRecordPaths()
  const name = (l: OpenLoan) => {
    const href = holdingHref(paths, { kind: 'loan', name: l.name, member: l.member })
    return href ? <Link to={href} className="link-accent ledger-loan">{l.name}</Link> : l.name
  }
  if (!loans.length) return <p className="ledger-muted">{t('pages.overview.ledger.noLoans')}</p>
  return <>
    {next && <p className="ledger-next">
      <span className="ledger-muted">{t('pages.overview.ledger.nextPayment')}</span>
      <strong>{money(next.payment, next.loan.currency)}</strong>
      <span>{t('pages.overview.ledger.nextOn', { day: fmtDay(next.date), name: next.loan.name })}</span>
    </p>}
    <EntryTable label={t('modules.loans.title')} reading><thead><tr>
      <th scope="col">{t('pages.overview.ledger.name')}</th><th scope="col">{t('pages.overview.ledger.ends')}</th>
    </tr></thead><tbody>{loans.map(l => <tr key={accountKey(l.name, l.member)}>
      <th scope="row">{name(l)}{owner === null && l.member && <small>{l.member}</small>}</th>
      <td className="ledger-amount">{fmtMonth(l.ends)}</td>
    </tr>)}</tbody></EntryTable>
  </>
}

export function OverviewAccounts({ snapshot, owner, preset }: { snapshot: FinanceSnapshot; owner: string | null; preset: CapitalHistoryPreset }) {
  const { t } = useTranslation()
  const { fmt } = useDashboard()
  const { hidden } = usePrivacy()
  const rows = useMemo(() => accountRows(snapshot), [snapshot]).filter(r => owner === null || r.member === owner)
  const range = capitalPresetRange(snapshot.history, preset)
  const months: string[] = []
  if (range) for (let m = range.from; m <= range.to; m = shiftMonth(m, 1)) months.push(m)
  const history = useMemo(() => new Map(snapshot.balanceHistory.map(point => [point.month, new Map(point.accounts.map(r => [accountKey(r.name, r.member), r.valueBase]))])), [snapshot.balanceHistory])
  if (!snapshot.capital) return null
  const end = monthOf(snapshot.capital.date)
  const trends = new Map(rows.map(r => {
    const key = accountKey(r.name, r.member)
    return [key, months.map(m => m === end ? r.balance : history.get(m)?.get(key) ?? null)]
  }))
  // a column of nothing but "limited history" is left out until one account has two balances
  const hasTrend = [...trends.values()].some(values => values.filter(v => v !== null).length > 1)
  return <section className="card card--p overview-ledger" aria-labelledby="overview-ledger-title">
    <h2 className="overview__title" id="overview-ledger-title">{t('pages.overview.ledger.title')}</h2>
    <div className="overview-ledger__books">
      <div><h3>{t('routes.accounts')}</h3>
        {!rows.length ? <p className="ledger-muted">{t('pages.overview.ledger.noAccounts')}</p> :
          <EntryTable label={t('routes.accounts')} reading><thead><tr>
            <th scope="col">{t('pages.overview.ledger.name')}</th>{hasTrend && <th scope="col">{t(`pages.overview.ledger.over.${preset}`)}</th>}<th scope="col">{t('pages.overview.ledger.balanceMonth', { month: fmtMonthName(end) })}</th>
          </tr></thead><tbody>{rows.map(r => {
            const key = accountKey(r.name, r.member)
            return <tr key={key}>
              <th scope="row">{r.name}{owner === null && <small>{r.member || t('pages.netWorth.noMember')}</small>}</th>
              {hasTrend && <td className="ledger-trend"><BalanceTrend months={months} values={trends.get(key) ?? []} /></td>}
              <td className="ledger-amount"><strong>{r.balance === null ? t('common.noData') : fmt(r.balance)}</strong>
                {r.delta !== null && <small>{hidden ? PRIVACY_MASK : r.delta === 0 ? t('pages.overview.ledger.unchanged') : signed(r.delta, fmt)}</small>}
              </td></tr>
          })}</tbody></EntryTable>}
      </div>
      <div><h3>{t('modules.loans.title')}</h3><LoanEnds loans={snapshot.openLoans.filter(l => owner === null || l.member === owner)} owner={owner} /></div>
    </div>
  </section>
}
