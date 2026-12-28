import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { periodFlows } from '../../domain/cashflowPeriod'
import { incomeFlow, type FlowPart, type KeptKey } from '../../domain/incomeFlow'
import type { CashflowRowBase, FlowExtra } from '../../domain/types'
import { Disclosure } from '../../components/ui/Disclosure'
import { Link } from '../../components/ui/Link'
import { OwnerAvatar } from '../../components/ui/OwnerAvatar'
import { SegmentedPills } from '../../components/ui/SegmentedPills'
import { fmtMonth, fmtPct } from '../../lib/formatters'
import '../../styles/accounts.css'

interface IncomeFlowCardProps {
  rows: CashflowRowBase[]
  extras: FlowExtra[]
  /** The period's months with flows, oldest first */
  months: string[]
  members: string[]
  /** The period's name, for the line of a period with nothing to show */
  periodName: string
  /** The dashboard's money, masked in privacy mode */
  fmt: (v: number) => string
  /** The categories screen on a month, to fix its lines; null — a viewer, no link */
  splitTo: ((month: string) => string) | null
}

const P = 'cashflowPage.flow'
const pct = (share: number) => fmtPct(share, { preserveNonzero: true })
const sum = (parts: FlowPart[], key: 'amount' | 'share') => parts.reduce((n, p) => n + p[key], 0)

/**
 * "Where the income went" for the page's period, for the family or one of its people: the sentence, one bar of what was
 * kept and what was spent, and both as lists. A problem (a missing rate, a month whose categories exceed its amounts) is
 * said instead of a picture that would not balance.
 */
export function IncomeFlowCard({ rows, extras, months, members, periodName, fmt, splitTo }: IncomeFlowCardProps) {
  const { t } = useTranslation()
  const titleId = useId()
  const [chosen, setChosen] = useState<string | null>(null)
  // who has flows in the period; a person the period moved away from gives way to the family
  const people = members.filter(m => extras.some(e => e.member === m && months.includes(e.month)))
  const person = chosen !== null && people.includes(chosen) ? chosen : null
  const flow = incomeFlow(periodFlows(person === null ? rows : rows.filter(r => r.member === person), months), months, extras, person)

  const card = (body: ReactNode) => (
    <section className="card card--p cf-card cf-flow" aria-labelledby={titleId}>
      <div className="card-hd--row cf-card__head">
        <h2 className="card-hd" id={titleId}>{t(`${P}.title`)}</h2>
        {people.length > 1 && <SegmentedPills appearance="owners" ariaLabel={t(`${P}.who`)} items={[null, ...people]} active={person} onSelect={setChosen}
          label={m => m === null ? t('pages.overview.balances.family') : <><OwnerAvatar member={m} members={members} />{m}</>} />}
      </div>
      {body}
    </section>
  )
  if ('problem' in flow) {
    const month = flow.problem === 'linesExceed' ? fmtMonth(flow.month) : ''
    return card(flow.problem !== 'linesExceed'
      ? <p className="note">{t(`${P}.${flow.problem}`)}</p>
      : <p className="note">{t(`${P}.linesExceed`, { month })}{splitTo && <>{' '}<Link to={splitTo(flow.month)} className="link-accent">{t(`${P}.linesExceedFix`, { month })}</Link></>}</p>)
  }
  if (flow.total <= 0) return card(<p className="empty">{t(`${P}.empty`, { period: periodName })}</p>)

  const kept = sum(flow.kept, 'amount'), spent = sum(flow.spent, 'amount'), keptShare = sum(flow.kept, 'share')
  const paidDown = flow.kept.find(p => p.key === 'paidDown')?.amount ?? 0
  const overspent = flow.net < 0
  const sentence = overspent
    ? t(paidDown > 0 ? `${P}.findingOverspentPaid` : `${P}.findingOverspent`, { amount: fmt(-flow.net), paidDown: fmt(paidDown) })
    : t(`${P}.finding`, { income: fmt(flow.income), saved: fmt(flow.saved), spent: fmt(spent) })
  const name = (key: FlowPart['key']) => t(`${P}.node.${key}`)
  const last = months.at(-1)

  return card(<>
    <p className="cf-flow__finding">{sentence}</p>
    {!overspent && paidDown > 0 && <Disclosure variant="inline" title={t(`${P}.why`, { net: fmt(flow.net) })}>
      <p className="note">{t(`${P}.whyText`, { net: fmt(flow.net), paidDown: fmt(paidDown) })}</p>
    </Disclosure>}
    <div className="cf-flow__picture" role="img" aria-label={[...flow.kept.map(p => `${name(p.key)} ${pct(p.share)}`), `${t(`${P}.spentTotal`)} ${pct(100 - keptShare)}`].join(', ')}>
      <div className="cf-flow__braces">
        {kept > 0 && <span style={{ flexGrow: keptShare }}>{t(`${P}.keptTotal`)} {pct(keptShare)}</span>}
        {spent > 0 && <span style={{ flexGrow: 100 - keptShare }}>{t(`${P}.spentTotal`)} {pct(100 - keptShare)}</span>}
      </div>
      <div className="cf-track cf-flow__bar">
        {flow.kept.map(p => <i key={p.key} className={KEPT_TONE[p.key]} style={{ width: `${p.share}%` }} />)}
        {spent > 0 && <i className="cf-kind--optional" style={{ width: `${100 - keptShare}%` }} />}
      </div>
    </div>
    <div className="cf-flow__columns">
      {kept > 0 && <dl>
        <div className="cf-flow__sum"><dt>{t(`${P}.keptTotal`)}</dt><dd className="num">{fmt(kept)}</dd></div>
        {flow.kept.map(p => <div key={p.key}><dt><i className={`cf-swatch ${KEPT_TONE[p.key]}`} />{name(p.key)}</dt><dd className="num">{fmt(p.amount)}</dd></div>)}
      </dl>}
      {spent > 0 && <dl>
        <div className="cf-flow__sum"><dt><i className="cf-swatch cf-kind--optional" />{t(`${P}.spentTotal`)}</dt><dd className="num">{fmt(spent)}</dd></div>
        {flow.spent.map(p => (
          <div key={p.key}>
            <dt>{name(p.key)}{p.key === 'notSplit' && splitTo && last && Math.round(p.amount) > 0 && <>{', '}<Link to={splitTo(last)} className="link-accent">{t('cashflowPage.expenses.split')}</Link></>}</dt>
            <dd className="num">{fmt(p.amount)}</dd>
          </div>))}
      </dl>}
    </div>
    {!overspent && Math.round(flow.taken) > 0 && <p className="note">{t(`${P}.keptMoved`, { amount: fmt(flow.taken) })}</p>}
    {flow.taken > 0 && flow.newLoans.length > 0 && <p className="note">{t(`${P}.newLoans`, { names: flow.newLoans.join(', ') })}</p>}
  </>)
}

const KEPT_TONE: Record<KeptKey, string> = { stayed: 'cf-flow__stayed', paidDown: 'cf-flow__paid', invested: 'cf-flow__invested' }
