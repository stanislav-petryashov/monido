import { useId, useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { LoanEarlyPayment } from '../../../../domain/loans'
import { fmtDayNumeric } from '../../../../lib/formatters'
import { useMoney } from '../../../../lib/privacy'
import { RowMenu } from '../../ui/RowMenu'
import { strategyDone } from '../loanForm'

interface EarlyPaymentsProps {
  payments: LoanEarlyPayment[]
  /** The loan's currency */
  currency: string
  /** Their sum, beside the title */
  total: number
  /** A new payment's editor, over the list */
  adding: ReactNode
  /** The payment being edited and its editor in place of its row */
  editing: { rowid: number; editor: ReactNode } | null
  /** The rows' actions; null — none (a viewer) */
  actions: { edit: (ep: LoanEarlyPayment) => void; remove: (id: number) => void } | null
}

/**
 * A loan's early payments, newest first: the day, what it reduced and the note, the amount. A press edits the payment (the
 * bank's new payment and principal credit are in its editor; a viewer has them in the row), «···» deletes it too. While an editor is open the card takes the whole width.
 */
export function EarlyPayments({ payments, currency, total, adding, editing, actions }: EarlyPaymentsProps) {
  const { t } = useTranslation()
  const titleId = useId()
  const masked = useMoney()
  const newestFirst = useMemo(() => payments.slice().sort((a, b) => String(b.payment_date).localeCompare(String(a.payment_date))), [payments])
  const amount = (v: unknown) => masked(Number(v), currency)
  return (
    <section className={adding || editing ? 'admin-panel record-pair__wide' : 'admin-panel'} aria-labelledby={titleId}>
      <div className="panel-head">
        <h2 className="panel-title" id={titleId}>{t('data.loans.ep.title')}</h2>
        {(payments.length > 0 || !adding) && <span className="note">{payments.length > 0 ? amount(total) : t('data.loans.ep.empty')}</span>}
      </div>
      {adding}
      {payments.length > 0 && (
        <ul className="row-list">
          {newestFirst.map(ep => {
            const day = fmtDayNumeric(String(ep.payment_date))
            return editing?.rowid === ep.rowid ? <li key={ep.rowid}>{editing.editor}</li> : (
              <li key={ep.rowid} className="row-list__row">
                <div className="row-list__text">
                  <strong>{actions ? <button type="button" className="row-press" aria-label={t('data.loans.ep.editOn', { date: day })} onClick={() => actions.edit(ep)}>{day}</button> : day}</strong>
                  <span className="note">{[
                    t(strategyDone(ep.strategy)), ep.notes,
                    !actions && Number(ep.new_payment) > 0 && `${t('data.loans.ep.newPayment')}: ${amount(ep.new_payment)}`,
                    !actions && Number(ep.principal_credit) > 0 && `${t('data.loans.ep.credited')}: ${amount(ep.principal_credit)}`,
                  ].filter(Boolean).join(', ')}</span>
                </div>
                <span className="row-list__value">{amount(ep.amount)}</span>
                {actions && <RowMenu label={`${day}, ${amount(ep.amount)}`} items={[
                  { label: t('data.common.edit'), onSelect: () => actions.edit(ep) },
                  { label: t('data.common.delete'), onSelect: () => actions.remove(ep.rowid), danger: true },
                ]} />}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
