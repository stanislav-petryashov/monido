import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import type { CashflowPeriodView } from '../../domain/cashflowPeriod'
import { OwnerAvatar } from '../../components/ui/OwnerAvatar'
import { fmtPct } from '../../lib/formatters'
import { ownerName } from '../../lib/ownerName'

/** Who brought, who spent and what each of them saved over the period, the larger income first; a loan payment counts to the loan's owner. */
export function PeopleCard({ people, members, fmt }: { people: CashflowPeriodView['members']; members: string[]; fmt: (v: number) => string }) {
  const { t } = useTranslation()
  const id = useId()
  const money = (v: number | null) => (v === null ? '—' : fmt(v))
  return (
    <section className="card card--p" aria-labelledby={id}>
      <h2 className="panel-title" id={id}>{t('cashflowPage.people.title')}</h2>
      <ul className="row-list cf-people">
        {[...people].sort((a, b) => (b.income ?? -1) - (a.income ?? -1)).map(p => {
          const overspent = p.net !== null && Math.round(p.net) < 0
          return (
            <li key={p.member} className="row-list__row">
              <OwnerAvatar member={p.member} members={members} />
              <div className="row-list__text"><strong>{ownerName(p.member) || '—'}</strong><span className="note">{t('cashflowPage.people.flows', { income: money(p.income), expense: money(p.expense) })}</span></div>
              <p className="row-list__value">{money(overspent ? -p.net! : p.net)}
                <span className="note">{overspent ? t('cashflowPage.people.overspent') : p.rate === null ? t('cashflowPage.people.saved') : t('cashflowPage.people.savedRate', { rate: fmtPct(p.rate) })}</span></p>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
