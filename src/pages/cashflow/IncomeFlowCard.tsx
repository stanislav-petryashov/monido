import { ownerName } from '../../lib/ownerName'
import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { periodFlows } from '../../domain/cashflowPeriod'
import { incomeFlow, type FlowPart } from '../../domain/incomeFlow'
import type { CashflowRowBase, FlowExtra } from '../../domain/types'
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
const pct = (share: number | null) => (share === null ? '' : fmtPct(share, { preserveNonzero: true }))
const TONE: Record<FlowPart['key'], string> = { saved: 'cf-flow__saved', paidDown: 'cf-flow__paid', spent: 'cf-kind--optional' }

/**
 * "Where the income went" for the page's period, for the family or one of its people: the sentence, whose amounts add up
 * to the income, one bar of what was saved, paid down and spent, and the same as lists with their shares of the income.
 * A problem (a missing rate, a month whose categories exceed its amounts) is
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
        {people.length > 1 && <SegmentedPills ariaLabel={t(`${P}.who`)} items={[null, ...people]} active={person} onSelect={setChosen}
          label={m => m === null ? t('pages.overview.balances.family') : <><OwnerAvatar member={m} members={members} />{ownerName(m)}</>} />}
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
  if (flow.parts.length === 0) return card(<p className="empty">{t(`${P}.empty`, { period: periodName })}</p>)

  const { net, paidDown, spent } = flow
  const overspent = net < 0
  const sentence = t(`${P}.finding${overspent ? 'Overspent' : ''}${paidDown > 0 ? 'Paid' : ''}`,
    { income: fmt(flow.income), spent: fmt(spent), net: fmt(Math.abs(net)), paidDown: fmt(paidDown) })
  const part = (key: FlowPart['key']) => flow.parts.find(p => p.key === key)
  const last = months.at(-1)
  const row = (key: string, name: ReactNode, amount: number, { tone, share, head }: { tone?: string; share?: number | null; head?: boolean } = {}) => (
    <div key={key} className={head ? 'cf-flow__sum' : undefined}>
      <dt>{tone && <i className={`cf-swatch ${tone}`} />}{name}</dt><dd className="num">{fmt(amount)}</dd>
      {share != null && <dd className="cf-flow__share num">{pct(share)}</dd>}
    </div>
  )
  const main = (key: FlowPart['key'], head = false) => {
    const p = part(key)
    return p && row(key, t(`${P}.node.${key}`), p.amount, { tone: TONE[key], share: p.share, head })
  }

  const overspentRow = flow.moved.length > 0 && row('overspent', t(`${P}.node.overspent`), -net, { head: true })
  return card(<>
    <p className="cf-flow__finding">{sentence}</p>
    <div className="cf-track cf-flow__bar" role="img" aria-label={flow.parts.map(p => `${t(`${P}.node.${p.key}`)} ${pct(p.share)}`.trim()).join(', ')}>
      {flow.parts.map(p => <i key={p.key} className={TONE[p.key]} style={{ width: `${p.width}%` }} />)}
    </div>
    <div className="cf-flow__columns">
      {(paidDown > 0 || part('saved') || flow.moved.length > 0) && <dl>
        {overspent ? overspentRow : main('saved', flow.moved.length > 0)}
        {flow.moved.map(m => row(m.key, t(`${P}.node.${m.key}`), m.amount))}
        {main('paidDown', flow.moved.length > 0)}
      </dl>}
      {spent > 0 && <dl>
        {main('spent', true)}
        {flow.spentOn.map(p => row(p.key, <>{t(`${P}.node.${p.key}`)}{p.key === 'notSplit' && splitTo && last && <>{', '}<Link to={splitTo(last)} className="link-accent">{t('cashflowPage.expenses.split')}</Link></>}</>, p.amount))}
      </dl>}
    </div>
    {(overspent || flow.moved.some(m => m.key === 'fromAccounts')) && flow.newLoans.length > 0 && <p className="note">{t(`${P}.newLoans`, { names: flow.newLoans.join(', ') })}</p>}
  </>)
}
