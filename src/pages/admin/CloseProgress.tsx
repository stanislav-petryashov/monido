import type { ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { accountKey, type AccountKey } from '../../domain/accounts'
import { monthEnd } from '../../domain/dates'
import type { DraftRow } from '../../domain/monthClose'
import { fmtDayYear, fmtMonth, fmtMonthOf } from '../../lib/formatters'
import { Disclosure } from '../../components/ui/Disclosure'
import { Link } from '../../components/ui/Link'
import { rowLabel } from './closeRows'

interface CloseProgressProps {
  rows: DraftRow[]
  filledOf: (row: DraftRow) => boolean
  month: string
  flows: boolean
  loans: boolean
  /** no month is closed yet: today's balances are fine as the starting ones */
  first: boolean
  /** On the first close: the page that loads a statement instead of typing */
  statementsPath?: string
  /** The open months after this one, said in one line under the lead */
  later?: string[]
  /** Beside the title: the undo of the last closed month */
  action?: ReactNode
  onJump?: (key: AccountKey) => void
}

/** The month's header: its title (and the undo beside it), one lead line, the months that wait, the help. */
export function CloseProgress({ rows, filledOf, month, flows, loans, first, statementsPath, later = [], action, onJump }: CloseProgressProps) {
  const { t } = useTranslation()
  const missing = rows.length > 12 ? rows.filter(r => !filledOf(r)) : []
  // no account yet: what to do first; the statement and the help are about accounts
  const empty = first && rows.length === 0
  return (
    <header className="close-intro">
      <div className="close-intro__head">
        <h2 className="close-intro__title">{t('data.close.periodTitle', { month: fmtMonthOf(month) })}</h2>
        {action}
      </div>
      <p className="close-intro__description">
        {t(empty ? 'data.close.firstTime' : first ? 'data.close.hintStart' : flows ? 'data.close.periodIntro' : 'data.close.periodIntroBalance', { date: fmtDayYear(monthEnd(month)) })}
      </p>
      {!empty && statementsPath && <p className="close-intro__description"><Trans i18nKey="data.close.statement" components={{ ask: <Link to={statementsPath} className="link-accent" /> }} /></p>}
      {later.length > 0 && <p className="close-intro__later">{t('data.close.later', { months: later.map(fmtMonth).join(', ') })}</p>}
      {!empty && <div className="close-intro__tools">
        <Disclosure variant="inline" className="close-entry-help" title={t(flows ? 'data.close.entryHelp' : 'data.close.entryHelpBalance')}>
          <p>{t(flows ? 'data.close.hintEntry' : 'data.close.hintBalance')}</p>
          <p>{t(flows ? 'data.close.unchangedHelp' : 'data.close.unchangedHelpBalance')}</p>
          {flows && loans && <p>{t('monthClose.loans.expenseHint')}</p>}
        </Disclosure>
        {missing.length > 0 && <Disclosure variant="inline" title={t('data.close.showMissing')}>
          <ul>{missing.map(r => {
            const key = accountKey(r.name, r.member)
            return <li key={key}>{onJump ? <button type="button" className="link-quiet" onClick={() => onJump(key)}>{rowLabel(r, rows)}</button> : rowLabel(r, rows)}</li>
          })}</ul>
        </Disclosure>}
      </div>}
    </header>
  )
}
