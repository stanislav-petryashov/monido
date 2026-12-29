import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AvailabilityPartKey, availabilityParts, confirmationProgress, CushionView } from '../../../domain/availability'
import { round2 } from '../../../domain/fx'
import { CUSHION_GOAL_MONTHS } from '../../../domain/health'
import { fmtMonth, fmtMonths, fmtPct } from '../../../lib/formatters'
import { PRIVACY_MASK, usePrivacy } from '../../../lib/privacy'
import { RecordKpis } from '../../cards/RecordKpis'
import { Disclosure } from '../../ui/Disclosure'
import { FlowBar } from './FlowBar'

interface AvailabilityHeroProps {
  month: string
  baseCurrency: string
  parts: ReturnType<typeof availabilityParts>
  progress: ReturnType<typeof confirmationProgress>
  /** What the money may be called (`cushionView`); null with `parts` */
  cushion: CushionView | null
  /** What bank accounts are overdrawn by, already off the figures */
  overdrawn: number
  /** Why the total waits although every account is confirmed; null — it does not */
  blockedNote: string | null
  /** Opens the first unconfirmed account; undefined — a viewer, or nothing to confirm */
  onConfirm?: () => void
  /** An editor is open: the page's one primary action is there */
  editing: boolean
  /** The why-line links (the goals and health modules), keyed by part */
  links: Partial<Record<'reserve' | 'goals', ReactNode>>
  money: (value: number, currency?: string) => string
}

/**
 * Confirmed: the free amount beside where the money sits or, while it is under the emergency fund's goal, all of it as
 * the family's cushion with the months it lasts; the bar and the minis need parts to show. Waiting: how many answers are missing and the first question.
 */
export function AvailabilityHero({ month, baseCurrency, parts, progress, cushion, overdrawn, blockedNote, onConfirm, editing, links, money }: AvailabilityHeroProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const masked = (text: string) => hidden ? PRIVACY_MASK : text
  if (!parts || !cushion) {
    const asked = progress.waiting[0]
    return <section className="card card--p avail-hero" aria-label={t('availability.heroLabel')}>
      <div>
        <div className="figure-label">{t('availability.atOnceLabel', { month: fmtMonth(month) })}</div>
        <div className="avail-hero__big">{asked ? t('availability.waitingFor', { count: progress.waiting.length }) : '—'}</div>
        {blockedNote && <p className="avail-hero__lead" role="status">{blockedNote}</p>}
      </div>
      <div className="avail-wait">
        {asked && <div className="card-hd">{t('availability.question', { name: asked.name })}</div>}
        {onConfirm && <button type="button" className={`btn ${editing ? 'btn--ghost' : 'btn--primary'}`} onClick={onConfirm}>{t('availability.answer')}</button>}
        <Disclosure variant="inline" title={t('availability.howCounted')}><p className="avail-hero__lead">{t('availability.waitHow')}</p></Disclosure>
      </div>
    </section>
  }
  const amount = (key: AvailabilityPartKey) => parts.parts.find(p => p.key === key)!.amount
  const reserve = amount('reserve'), free = amount('free')
  const { perMonth } = cushion
  // money promised to goals or payments is at once too, but the months are not counted from it
  const promised = !hidden && cushion.atHand !== null && cushion.months !== null && amount('goals') + amount('commitments') > 0
  // privacy mode does not tell which side of the goal the money is on
  const isFree = cushion.free && !hidden
  const drawn = cushion.split || cushion.free
  const label = isFree ? 'freeLabel' : amount('unavailable') > 0 ? 'atOnceLabel' : 'onAccountsLabel'
  const goalMonths = fmtMonths(CUSHION_GOAL_MONTHS)
  const lead = hidden ? null : <>
    {cushion.short && <p className="avail-hero__lead">{t(cushion.split ? 'availability.shortSplit' : 'availability.shortAll', { months: fmtMonths(cushion.months), goalMonths, goal: money(cushion.goal!, baseCurrency) })}</p>}
    {isFree && <p className="avail-hero__lead">{perMonth === null ? t('availability.freeLead') : t('availability.freeLeadMonths', { months: fmtMonths(round2(free / perMonth)) })}</p>}
    {overdrawn > 0 && <p className="note">{t('availability.overdrawn', { amount: money(overdrawn, baseCurrency) })}</p>}
    {cushion.short && <p className="note">{t('availability.spendingNote', { amount: money(perMonth!, baseCurrency) })}</p>}
    {perMonth === null && <p className="note">{t('availability.noCoverage')}</p>}
  </>
  const reserveMeta = reserve === 0 && !hidden ? t('availability.reserveNone', { months: goalMonths }) : [perMonth !== null && t('availability.reserveMonths', { months: masked(fmtMonths(round2(reserve / perMonth))) }), t('availability.reserveGoal', { months: goalMonths })].filter(Boolean).join(', ')
  return <section className="card card--p avail-hero" aria-label={t('availability.heroLabel')}>
    <div>
      <div className="figure-label">{t(`availability.${label}`, { month: fmtMonth(month) })}</div>
      <div className="avail-hero__big num">{money(isFree ? free : parts.available, baseCurrency)}</div>
      {drawn && lead}
      {drawn && <RecordKpis className="avail-mini" cells={[
        { key: 'reserve', label: t('availability.reserveSetAside'), value: money(reserve, baseCurrency), meta: reserveMeta || null },
        { key: 'available', label: t(promised ? 'availability.allLiquid' : 'availability.available'), value: money(promised ? cushion.atHand! : parts.available, baseCurrency), meta: cushion.months === null ? t('availability.availableShare', { share: masked(fmtPct(parts.availableShare)) }) : t('availability.availableMonths', { months: masked(fmtMonths(cushion.months)) }) },
      ]} />}
    </div>
    {drawn ? <FlowBar parts={parts} free={isFree} baseCurrency={baseCurrency} links={links} money={money} /> : <div className="avail-hero__say">{lead}</div>}
  </section>
}
