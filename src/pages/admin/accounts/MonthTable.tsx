import { IconPencil } from '@tabler/icons-react'
import { ShowAll } from '../../../components/ui/ShowAll'
import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { shiftMonth } from '../../../domain/dates'
import { round2 } from '../../../domain/fx'
import { fmtMoney, fmtMonth, fmtMonthYear } from '../../../lib/formatters'
import { PHONE, useMedia } from '../../../lib/media'
import { signed } from '../../../lib/pageHelpers'
import { Notice } from '../../../components/ui/Notice'
import { PRIVACY_MASK, usePrivacy } from '../../../lib/privacy'
import { useWithCurrency } from '../../../lib/withCurrency'
import { useSeveralCurrencies } from '../../../lib/useFinanceData'

/** One month of an account: its balance row and its flow row (null rowid — none) */
export interface MonthRecord {
  ym: string
  balance: number; balanceRowid: number | null
  active_income: number; passive_income: number; expense: number
  cfRowid: number | null
  /** An investment account's deposits of the month (account_transfers); null — not known */
  deposited: number | null
}

/** The newest months the table shows before "Show all" */
const CAP = 12

interface MonthTableProps {
  /** The account's months, newest first */
  history: MonthRecord[]
  currency: string
  /** Months after it are marked not closed; null — unknown */
  closedThrough: string | null
  /** The income and expense columns: the account has a non-zero flow */
  hasFlows: boolean
  /** The note that the account keeps only its balance (cash flow on, no flows) */
  balanceOnly: boolean
  /** The pencil on each row, which opens the month editor; null — the viewer cannot edit */
  onCorrect: ((rec: MonthRecord) => void) | null
  /** The month editor, drawn above the table */
  editor?: ReactNode
}

/**
 * «Monthly history»: month, balance, the change against the month before («—» for the first month and after a gap),
 * income and expenses when the account has any, all in whole units, the pencil; newest first, the last 12 until «Show all N months».
 * Keyed by the account, so a new account starts folded.
 */
export function MonthTable({ history, currency, closedThrough, hasFlows, balanceOnly, onCorrect, editor }: MonthTableProps) {
  const { t } = useTranslation()
  const withCurrency = useWithCurrency()
  const several = useSeveralCurrencies()
  const { hidden } = usePrivacy()
  const titleId = useId()
  const tableId = useId()
  const [all, setAll] = useState(false)
  const shown = all ? history : history.slice(0, CAP)
  // the currency is in the headers, when there is more than one
  const money = (v: number) => (hidden ? PRIVACY_MASK : fmtMoney(v))
  const phone = useMedia(PHONE)
  const inCurrency = (label: string) => (phone ? label : withCurrency(label, currency))
  const changeOf = (i: number): number | null => {
    const rec = history[i]; const prev = history[i + 1]
    if (!prev || rec.balanceRowid === null || prev.balanceRowid === null || prev.ym !== shiftMonth(rec.ym, -1)) return null
    return round2(rec.balance - prev.balance)
  }
  return (
    <section className="admin-panel" aria-labelledby={titleId}>
      <div className="card-hd--row acc-card__hd">
        <h2 className="card-hd" id={titleId}>{t('data.accounts.history')}</h2>
        {history.length > 0 && <span className="acc-card__meta">{[
          history.length > 1 && (all || history.length <= CAP ? t('pages.accounts.table.metaAll', { n: history.length }) : t('pages.accounts.table.metaLast', { n: CAP })),
          phone && several && t('pages.accounts.table.amountsIn', { currency }),
        ].filter(Boolean).join(', ')}</span>}
      </div>
      {editor}
      {balanceOnly && <Notice as="p" tone="subtle">{t('pages.accounts.table.noFlows')}</Notice>}
      {history.length > 0 ? (
        <div className="admin-table-scroll">
          <table id={tableId} className="admin-table acc-months">
            <thead>
              <tr>
                <th>{t('data.field.month')}</th>
                <th className="td-num">{inCurrency(t('data.field.balance'))}</th>
                <th className="td-num">{inCurrency(t('pages.accounts.table.change'))}</th>
                {hasFlows && <>
                  <th className="td-num acc-months__flow">{inCurrency(t('pages.accounts.flows.income'))}</th>
                  <th className="td-num acc-months__flow">{inCurrency(t('pages.accounts.flows.expense'))}</th>
                </>}
                {onCorrect && <th className="td-actions"><span className="sr-only">{t('data.common.edit')}</span></th>}
              </tr>
            </thead>
            <tbody>
              {shown.map((rec, i) => {
                const change = changeOf(i)
                return (
                  <tr key={rec.ym}>
                    <td className="td-name">
                      {fmtMonthYear(rec.ym)}
                      {closedThrough && rec.ym > closedThrough && <span className="close-table__meta">{t('data.accounts.notClosed')}</span>}
                    </td>
                    <td className="td-num">{rec.balanceRowid === null ? '—' : money(rec.balance)}</td>
                    <td className={change === null ? 'td-num td-muted' : 'td-num'}>{change === null ? '—' : signed(change, money)}</td>
                    {hasFlows && <>
                      <td className="td-num acc-months__flow">{rec.cfRowid === null ? '—' : money(rec.active_income + rec.passive_income)}</td>
                      <td className="td-num acc-months__flow">{rec.cfRowid === null ? '—' : money(rec.expense)}</td>
                    </>}
                    {onCorrect && (
                      <td className="td-actions">
                        <button type="button" className="icon-btn" title={t('data.accounts.editMonth', { month: fmtMonth(rec.ym) })} aria-label={t('data.accounts.editMonth', { month: fmtMonth(rec.ym) })}
                          onClick={() => onCorrect(rec)}><IconPencil size={18} aria-hidden="true" /></button>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">{t('data.accounts.noMonths')}</div>
      )}
      {history.length > CAP && (
        <ShowAll className="acc-months__more" expanded={all} onToggle={() => setAll(!all)} controls={tableId} label={t('data.accounts.showAll', { count: history.length })} />
      )}
    </section>
  )
}
