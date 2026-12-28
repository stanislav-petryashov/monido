import { Trans, useTranslation } from 'react-i18next'
import type { AccountFinding, AccountStats } from '../../../domain/accountStats'
import { fmtInMonth } from '../../../lib/formatters'
import { useMoney } from '../../../lib/privacy'

/** The balance's usual range over 12 months, in a line. */
export function UsualRange({ range, currency }: { range: NonNullable<AccountStats['range']>; currency: string }) {
  const masked = useMoney()
  return <p className="acc-range"><Trans i18nKey="pages.accounts.range.title" values={{ min: masked(range.min, currency), max: masked(range.max, currency) }} components={{ b: <b className="num" /> }} /></p>
}

/** A finding's params as the sentence reads them: `month` as «in <month> <year>», the amounts in the account's currency */
function findingValues(t: (key: string, params?: Record<string, unknown>) => string, params: AccountFinding['params'], money: (v: number) => string): Record<string, string | number> {
  return Object.fromEntries(Object.entries(params).map(([k, v]) => [k,
    k === 'month' ? t('dates.monthYear', { month: fmtInMonth(String(v)), year: String(v).slice(0, 4) }) : k === 'amount' || k === 'average' ? money(Number(v)) : v]))
}

/** What stands out about the account, each line only when the domain found it true (`accountStats().findings`). */
export function AccountFindings({ findings, currency }: { findings: AccountFinding[]; currency: string }) {
  const { t } = useTranslation()
  const masked = useMoney()
  if (findings.length === 0) return null
  const money = (v: number) => masked(v, currency)
  return (
    <ul className="acc-findings">
      {findings.map(f => (
        <li key={f.key}><Trans i18nKey={f.key} values={findingValues(t, f.params, money)} components={{ b: <b /> }} /></li>
      ))}
    </ul>
  )
}
