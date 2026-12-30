import { Trans, useTranslation } from 'react-i18next'
import { monthEnd } from '../../domain/dates'
import { fmtDayYear, fmtMonth } from '../../lib/formatters'
import { Disclosure } from '../../components/ui/Disclosure'
import { Link } from '../../components/ui/Link'

interface CloseProgressProps {
  month: string
  /** No account yet: what to do first; the statement and the help are about accounts */
  empty: boolean
  flows: boolean
  loans: boolean
  /** no month is closed yet: today's balances are fine as the starting ones */
  first: boolean
  /** On the first close: the page that loads a statement instead of typing */
  statementsPath?: string
  /** The open months after this one, said in one line under the lead */
  later: string[]
}

/** Under the page's title: the question of the month, the months that wait, the help. */
export function CloseProgress({ month, empty, flows, loans, first, statementsPath, later }: CloseProgressProps) {
  const { t } = useTranslation()
  const start = first && empty
  return (
    <header className="close-intro">
      <p>{t(start ? 'data.close.firstTime' : first ? 'data.close.hintStart' : 'data.close.balancesQuestion', { date: fmtDayYear(monthEnd(month)) })}</p>
      {!start && <Disclosure variant="inline" className="close-entry-help" title={t(flows ? 'data.close.entryHelp' : 'data.close.entryHelpBalance')}>
        <p>{t(flows ? 'data.close.hintEntry' : 'data.close.hintBalance')}</p>
        <p>{t(flows ? 'data.close.unchangedHelp' : 'data.close.unchangedHelpBalance')}</p>
        {flows && loans && <p>{t('monthClose.loans.expenseHint')}</p>}
      </Disclosure>}
      {!start && statementsPath && <p><Trans i18nKey="data.close.statement" components={{ ask: <Link to={statementsPath} className="link-accent" /> }} /></p>}
      {later.length > 0 && <p>{t('data.close.later', { months: later.map(fmtMonth).join(', ') })}</p>}
    </header>
  )
}
