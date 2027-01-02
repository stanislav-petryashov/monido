import { useTranslation } from 'react-i18next'
import type { MonthCheck } from '../../domain/monthClose'
import { fmtMonthName } from '../../lib/formatters'
import { useMoney } from '../../lib/privacy'

/** Whether the month adds up: the income less what was spent, against what the accounts gained. It never blocks the close. */
export function CloseCheck({ id, check, month, total }: { id: string; check: MonthCheck; month: string; total: number }) {
  const { t } = useTranslation()
  const money = useMoney()
  const amount = (value: number) => money(value, check.currency)
  const partial = check.accounts < total
  const fits = Math.abs(check.gap) < 1
  // an unfinished month is not judged: the accounts still empty may hold the difference
  const wrong = check.material && !partial
  // a loan paid straight to the seller, or a purchase paid past the accounts: half the gap or more, and it moves it that way
  const moved = check.gap > 0 ? check.borrowed : check.bought
  const hint = moved >= Math.abs(check.gap) / 2 ? (check.gap > 0 ? 'maybeBorrowed' : 'maybeBought')
    : check.depositsUnknown ? 'maybeDeposit' : check.gap > 0 ? 'maybeExpense' : 'maybeIncome'
  return (
    <section className="card card--p" aria-labelledby={id}>
      <div className="panel-head">
        <h2 id={id} className="panel-title">{t('data.close.check.title', { month: fmtMonthName(month) })}</h2>
        {partial && <p className="note">{t('data.close.check.partial', { count: check.accounts })}</p>}
      </div>
      <dl className="close-check-sum">
        <div><dt>{t('charts.income')}</dt><dd>{amount(check.income)}</dd></div>
        <div><dt>{t('charts.expenses')}</dt><dd>{amount(-check.expense)}</dd></div>
        {check.loans > 0 && <div><dt>{t('monthClose.loans.title')}</dt><dd>{amount(-check.loans)}</dd></div>}
        {check.early > 0 && <div><dt>{t('data.close.check.early')}</dt><dd>{amount(-check.early)}</dd></div>}
        {check.borrowed > 0 && <div><dt>{t('data.close.check.borrowed')}</dt><dd>{amount(check.borrowed)}</dd></div>}
        {check.bought > 0 && <div><dt>{t('data.close.check.bought')}</dt><dd>{amount(-check.bought)}</dd></div>}
        <div className="close-check-sum__total"><dt>{t('data.close.check.expected')}</dt><dd>{amount(check.expected)}</dd></div>
        <div><dt>{t('data.close.check.actual')}</dt><dd>{amount(check.actual)}</dd></div>
        <div className={wrong ? 'close-check-sum__gap close-check-sum__gap--wrong' : 'close-check-sum__gap'}>
          <dt>{t(fits ? 'data.close.check.fits' : partial ? 'data.close.check.gapSoFar' : 'data.close.check.gap')}</dt>
          <dd>{!fits && amount(Math.abs(check.gap))}</dd>
        </div>
      </dl>
      {wrong && <p className="note">{check.suspect ? t(check.suspect.why === 'zeros' ? 'data.close.check.maybeZeros' : 'data.close.check.maybeNew', { name: check.suspect.name }) : t(`data.close.check.${hint}`)}</p>}
    </section>
  )
}
