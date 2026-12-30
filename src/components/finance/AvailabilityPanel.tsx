import { Loading } from '../ui/Loading'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AccountValue, FinanceSnapshot } from '../../domain/types'
import { availabilityParts, confirmationProgress, cushionView } from '../../domain/availability'
import { emergencyFundMonths } from '../../domain/health'
import { Link } from '../ui/Link'
import { Card } from '../ui/Card'
import { SideSplit } from '../ui/SideSplit'
import { useAvailability } from '../../lib/useAvailability'
import { useCan } from '../../lib/rights'
import { useMoney, usePrivacy } from '../../lib/privacy'
import { useDiscardGuard } from '../../lib/useUnsavedChanges'
import { fmtMonth } from '../../lib/formatters'
import { AvailabilityShares, AvailabilitySummary } from './availability/AvailabilitySummary'
import { AccountRow } from './availability/AccountRow'
import { AskAgain } from './availability/AskAgain'
import { AssessmentEditor } from './availability/AssessmentEditor'
import '../../styles/availability.css'

const keyOf = (a: { name: string; member: string }) => `${a.name}\u0000${a.member}`

/** Available money: the accounts, each with the answer about it in place, and beside them the amount at hand or free with the question still open; then, once something is set aside, where the money sits. */
export function AvailabilityPanel({ snapshot }: { snapshot: FinanceSnapshot }) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const canEdit = useCan('edit')
  const money = useMoney()
  const { query, aggregate, save } = useAvailability(snapshot)
  const [open, setOpen] = useState<string | null>(null)
  const [chained, setChained] = useState(false)
  const [dirty, setDirty] = useState(false)
  // the stored answer the open editor started from while the person types: a refetch then leaves their input alone
  const [typedOver, setTypedOver] = useState<string | null>(null)
  const { discard } = useDiscardGuard(dirty && open !== null, () => save.isPending)
  const month = snapshot.asOf.capitalDate?.slice(0, 7)
  if (!month) return <Card><p>{t('availability.missingBalances')}</p></Card>
  if (query.isPending) return <Card><Loading className="empty" /></Card>
  if (query.isError) return <Card><p role="alert">{t('availability.loadError')}</p></Card>

  const parts = availabilityParts(aggregate)
  const progress = confirmationProgress(aggregate)
  const editable = canEdit && !hidden
  const links = {
    reserve: <Link to="/health#emergency_months" className="link-accent">{t('availability.healthLink')}</Link>,
    goals: <Link to="/goals" className="link-accent">{t('availability.goalsLink')}</Link>,
  }
  const blockedNote = progress.waiting.length > 0 ? null : aggregate.incomplete ? t('availability.missingBalances') : aggregate.accounts.some(r => r.account.valueBase === null) ? t('availability.missingRate') : null
  const show = (key: string | null) => discard(() => { setOpen(key); setChained(false); setDirty(false); setTypedOver(null); save.reset() })
  // one question at a time: an account without an answer comes first
  const due = editable && open === null && progress.waiting.length === 0 ? aggregate.accounts.find(r => r.due) : undefined
  const saved = (account: AccountValue) => {
    // the next unconfirmed account opens: after this one in the list, else from the top
    const at = progress.waiting.findIndex(a => keyOf(a) === keyOf(account))
    const rest = progress.waiting.filter(a => keyOf(a) !== keyOf(account))
    const next = (at >= 0 ? rest[at] : undefined) ?? rest[0]
    setDirty(false)
    setTypedOver(null)
    setOpen(next ? keyOf(next) : null)
    setChained(true)
  }

  const cushion = parts && cushionView(parts, snapshot.cashflow.avg12m, { amount: snapshot.moneyAtHand, months: emergencyFundMonths(snapshot) })

  return <>
    <Card>
      <SideSplit label={t('availability.heroLabel')} side={
        <AvailabilitySummary baseCurrency={snapshot.baseCurrency} aggregate={aggregate} parts={parts} progress={progress} cushion={cushion} blockedNote={blockedNote} money={money}
          editing={open !== null} onConfirm={editable && progress.waiting.length > 0 ? () => show(keyOf(progress.waiting[0])) : undefined}>
          {due && <AskAgain key={keyOf(due.account)} account={due.account} answer={due.assessment!} chained={chained} pending={save.isPending} error={save.error} money={money}
            onSame={() => save.mutate({ ...due.assessment!, month }, { onSuccess: () => setChained(true) })} onChange={() => show(keyOf(due.account))} />}
        </AvailabilitySummary>}>
        <h2 className="panel-title">{t('availability.accountsTitle', { month: fmtMonth(month) })}</h2>
        <ul className="row-list avail-rows">
          {aggregate.accounts.map(({ account, assessment, status, askAgain }) => {
            const key = keyOf(account)
            const isOpen = editable && open === key
            // an untouched editor starts again from what the server holds now (another device saved meanwhile)
            const stored = assessment ? [assessment.month, assessment.balance, assessment.available, assessment.reserve, assessment.goals, assessment.commitments].join('|') : ''
            return <AccountRow key={key} account={account} assessment={assessment} status={status} askAgain={askAgain} month={month} baseCurrency={snapshot.baseCurrency} money={money} open={isOpen}
              onAction={editable && account.value >= 0 ? () => show(isOpen ? null : key) : undefined}>
              {isOpen && <AssessmentEditor key={typedOver ?? stored} account={account} prior={assessment} chained={chained} month={month} balanceDate={snapshot.asOf.capitalDate!} pending={save.isPending} error={save.error} money={money}
                onDirty={d => { setDirty(d); setTypedOver(was => d ? was ?? stored : null) }} onCancel={() => show(null)} onSave={value => save.mutate(value, { onSuccess: () => saved(account) })} />}
            </AccountRow>
          })}
        </ul>
      </SideSplit>
    </Card>
    {/* the card comes with a fund past its goal: shown over hidden amounts it would tell which side they are on */}
    {!hidden && parts && cushion && (cushion.split || cushion.free) && <AvailabilityShares baseCurrency={snapshot.baseCurrency} parts={parts} cushion={cushion} links={links} money={money} />}
  </>
}
