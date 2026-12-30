import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { aggregateAvailability, AvailabilityPartKey, availabilityParts, confirmationProgress, CushionView } from '../../../domain/availability'
import { round2 } from '../../../domain/fx'
import { CUSHION_GOAL_MONTHS } from '../../../domain/health'
import { fmtMonths, fmtNum, fmtPct } from '../../../lib/formatters'
import { PRIVACY_MASK, usePrivacy } from '../../../lib/privacy'
import { RecordKpis } from '../../cards/RecordKpis'
import { Card } from '../../ui/Card'
import { Disclosure } from '../../ui/Disclosure'
import { FlowBar } from './FlowBar'

type Parts = NonNullable<ReturnType<typeof availabilityParts>>
type Money = (value: number, currency?: string) => string
const amountOf = (parts: Parts, key: AvailabilityPartKey) => parts.parts.find(p => p.key === key)!.amount

interface AvailabilitySummaryProps {
  baseCurrency: string
  aggregate: ReturnType<typeof aggregateAvailability>
  parts: Parts | null
  progress: ReturnType<typeof confirmationProgress>
  /** What the money may be called (`cushionView`); null with `parts` */
  cushion: CushionView | null
  /** Why the total waits although every account is confirmed; null — it does not */
  blockedNote: string | null
  /** Opens the first unconfirmed account; undefined — a viewer, or nothing to confirm */
  onConfirm?: () => void
  /** An editor is open: the page's one primary action is there */
  editing: boolean
  money: Money
  /** The question about an old answer */
  children?: ReactNode
}

/**
 * Beside the accounts. All told: the free amount or, while it is under the emergency fund's goal, all of it as the family's cushion with the
 * months it lasts. Waiting: the sum over the accounts already counted, how many they are and the first question.
 */
export function AvailabilitySummary({ baseCurrency, aggregate, parts, progress, cushion, blockedNote, onConfirm, editing, money, children }: AvailabilitySummaryProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const { counted, overdrawn } = aggregate
  const debt = overdrawn > 0 && !hidden && <p className="note">{t('availability.overdrawn', { amount: money(overdrawn, baseCurrency) })}</p>
  if (!parts || !cushion) {
    const asked = progress.waiting[0]
    return <>
      <div>
        <div className="figure-label">{t('availability.atOnceLabel')}</div>
        <p className="side-split__figure">{counted === null ? '—' : money(counted, baseCurrency)}</p>
        {counted !== null && <p>{t('availability.countedOf', { counted: fmtNum(progress.confirmed, 0), count: progress.total })}</p>}
        {counted !== null && debt}
      </div>
      {blockedNote && <p role="status">{blockedNote}</p>}
      {asked && <>
        <div className="side-split__block">
          <h3 className="side-split__title">{t('availability.leftToAnswer')}</h3>
          <p>{t('availability.question', { name: asked.name })}</p>
        </div>
        {onConfirm && <button type="button" className={`btn ${editing ? 'btn--ghost' : 'btn--primary'}`} onClick={onConfirm}>{t('availability.answer')}</button>}
        <Disclosure variant="inline" title={t('availability.howCounted')}><p>{t('availability.waitHow')}</p></Disclosure>
      </>}
    </>
  }
  const free = amountOf(parts, 'free')
  const { perMonth } = cushion
  // privacy mode does not tell which side of the goal the money is on
  const isFree = cushion.free && !hidden
  const label = isFree ? 'freeLabel' : amountOf(parts, 'unavailable') > 0 ? 'atOnceLabel' : 'onAccountsLabel'
  return <>
    <div>
      <div className="figure-label">{t(`availability.${label}`)}</div>
      <p className="side-split__figure">{money(isFree ? free : parts.available, baseCurrency)}</p>
    </div>
    {!hidden && <>
      {cushion.short && <p>{t(cushion.split ? 'availability.shortSplit' : 'availability.shortAll', { months: fmtMonths(cushion.months), goalMonths: fmtMonths(CUSHION_GOAL_MONTHS), goal: money(cushion.goal!, baseCurrency) })}</p>}
      {isFree && <p>{perMonth === null ? t('availability.freeLead') : t('availability.freeLeadMonths', { months: fmtMonths(round2(free / perMonth)) })}</p>}
      {debt}
      {cushion.short && <p className="note">{t('availability.spendingNote', { amount: money(perMonth!, baseCurrency) })}</p>}
      {perMonth === null && <p className="note">{t('availability.noCoverage')}</p>}
    </>}
    {children}
  </>
}

interface AvailabilitySharesProps {
  baseCurrency: string
  parts: Parts
  cushion: CushionView
  /** The why-line links (the goals and health modules), keyed by part */
  links: Partial<Record<'reserve' | 'goals', ReactNode>>
  money: Money
}

/** Once something is set aside or not available: the cushion, the money at once with its months, and where all of it sits */
export function AvailabilityShares({ baseCurrency, parts, cushion, links, money }: AvailabilitySharesProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const masked = (text: string) => hidden ? PRIVACY_MASK : text
  const reserve = amountOf(parts, 'reserve')
  const { perMonth } = cushion
  // money promised to goals or payments is at once too, but the months are not counted from it
  const promised = !hidden && cushion.atHand !== null && cushion.months !== null && amountOf(parts, 'goals') + amountOf(parts, 'commitments') > 0
  const goalMonths = fmtMonths(CUSHION_GOAL_MONTHS)
  const reserveMeta = reserve === 0 && !hidden ? t('availability.reserveNone', { months: goalMonths }) : [perMonth !== null && t('availability.reserveMonths', { months: masked(fmtMonths(round2(reserve / perMonth))) }), t('availability.reserveGoal', { months: goalMonths })].filter(Boolean).join(', ')
  return <Card className="avail-shares">
    <FlowBar parts={parts} free={cushion.free && !hidden} baseCurrency={baseCurrency} links={links} money={money} />
    <RecordKpis className="avail-mini" cells={[
      { key: 'reserve', label: t('availability.reserveSetAside'), value: money(reserve, baseCurrency), meta: reserveMeta || null },
      { key: 'available', label: t(promised ? 'availability.allLiquid' : 'availability.available'), value: money(promised ? cushion.atHand! : parts.available, baseCurrency), meta: cushion.months === null ? t('availability.availableShare', { share: masked(fmtPct(parts.availableShare)) }) : t('availability.availableMonths', { months: masked(fmtMonths(cushion.months)) }) },
    ]} />
  </Card>
}
