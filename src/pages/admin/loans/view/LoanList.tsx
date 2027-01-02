import { useTranslation } from 'react-i18next'
import { OwnerAvatar } from '../../../../components/ui/OwnerAvatar'
import { fmtDay, fmtDayNumeric, fmtMonthOf, fmtPct } from '../../../../lib/formatters'
import { useMoney } from '../../../../lib/privacy'
import '../../../../styles/accounts.css'
import '../../../../styles/progress-track.css'
import '../../../../styles/real-estate.css'
import '../../../../styles/loans.css'

/** A loan as the list shows it */
export interface ListLoan {
  name: string
  member: string
  currency: string
  /** Owed today (balanceToday), the principal for a loan not issued yet; null — closed by today */
  balance: number | null
  /** The share repaid, %; null — unknown */
  share: number | null
  /** The schedule's last payment; null — no schedule */
  last: string | null
  /** Status closed: the day, '' — none stored; null — open */
  closed: string | null
}

/** The family figures over the rows */
export interface ListTotals {
  /** Today, 'YYYY-MM-DD' */
  date: string
  /** The totals' currency; null — several and no snapshot */
  currency: string | null
  balance: number | null
  payment: number | null
  /** Payments to income, % (health.debt_payment_ratio); null — unknown */
  share: number | null
  endsNext: { from: string; paymentAfter: number } | null
}

interface LoanListProps {
  label: string
  loans: ListLoan[]
  members: string[]
  totals: ListTotals | null
  selected: string | null
  onSelect: (name: string) => void
  empty: string
}

/**
 * The Loans list: the family's debt today, under it the payments a month and what they become once the first loan ends; then a
 * row per loan: the owner's avatar, the name, the balance today, the share repaid as a bar, and in words with the month of the last
 * payment (a closed loan: the day it closed). Keeps `side-list` / `side-list__item`: the record pane hides and refocuses through them.
 */
export function LoanList({ label, loans, members, totals, selected, onSelect, empty }: LoanListProps) {
  const { t } = useTranslation()
  const show = useMoney()
  const money = (v: number | null, currency: string | null) => (v === null || currency === null ? '—' : show(v, currency))
  const monthYear = (date: string) => t('dates.monthYear', { month: fmtMonthOf(date.slice(0, 7)), year: date.slice(0, 4) })
  const total = totals && money(totals.balance, totals.currency)
  const payment = totals && money(totals.payment, totals.currency)
  return (
    <div className="side-list acc-list ln-list" role="group" aria-label={label}>
      {totals && loans.some(l => l.balance !== null) && (
        <div className="ln-total">
          <span className="figure-label">{t('modules.loans.owedOn', { date: fmtDay(totals.date) })}</span>
          <div className="hl__value" role="region" tabIndex={0} aria-label={total ?? ''}>{total}</div>
          {totals.payment !== 0 && (
            <p>{[
              totals.share === null ? t('data.loans.listing.payment', { payment }) : t('data.loans.listing.paymentShare', { payment, share: fmtPct(totals.share) }),
              totals.endsNext && t('data.loans.listing.then', { month: monthYear(totals.endsNext.from), payment: money(totals.endsNext.paymentAfter, totals.currency) }),
            ].filter(Boolean).join('. ')}</p>
          )}
        </div>
      )}
      {loans.map(l => (
        <button key={l.name} type="button" aria-current={l.name === selected ? 'true' : undefined} className="side-list__item record-row" onClick={() => onSelect(l.name)}>
          <OwnerAvatar member={l.member} members={members} />
          <span className="record-row__name">{l.name}</span>
          <span className="record-row__bal num">{l.balance === null ? '' : money(l.balance, l.currency)}</span>
          {l.share !== null && <span className="record-row__bar"><span className="progress-track" aria-hidden="true"><i style={{ width: `${l.share}%` }} /></span></span>}
          <span className="record-row__meta">{l.closed !== null
            ? l.closed ? t('data.loans.listing.closed', { date: fmtDayNumeric(l.closed) }) : t('data.loans.closedShort')
            : <>{l.share !== null && <><span className="sr-only">{t('data.loans.listing.repaid')} </span>{fmtPct(l.share, { digits: 0 })}{l.last && ', '}</>}{l.last && t('data.loans.listing.until', { month: monthYear(l.last) })}</>}</span>
        </button>
      ))}
      {loans.length === 0 && <p className="empty">{empty}</p>}
    </div>
  )
}
