import { createElement, useState, type ReactNode } from 'react'
import ClosedMonthResult from '../components/finance/ClosedMonthResult'
import { Trans, useTranslation } from 'react-i18next'
import { PageError } from '../components/PageError'
import { Card } from '../components/ui/Card'
import { Link } from '../components/ui/Link'
import { Notice } from '../components/ui/Notice'
import { PageSkeleton } from '../components/ui/Skeleton'
import { MONTH_RE, monthOf } from '../domain/dates'
import type { CapitalHistoryPreset } from '../lib/capitalHistory'
import { milestoneText } from '../lib/milestoneText'
import { PHONE, useMedia } from '../lib/media'
import { useMoney } from '../lib/privacy'
import { useAuth } from '../lib/authState'
import { useCan, useCanRunSetup } from '../lib/rights'
import { useClientModules } from '../modules/client'
import { useSnapshot } from '../lib/useFinanceData'
import { CapitalSummary } from './overview/CapitalSummary'
import { HouseholdReview } from './overview/HouseholdReview'
import { NextPayments } from './overview/NextPayments'
import { SpendingRoomCard } from './overview/SpendingRoomCard'
import '../styles/overview.css'

/** A notice with a bold title, a sentence and the button to act on it */
function OverviewNotice({ title, text, to, cta }: { title: string; text?: ReactNode; to: string; cta: string }) {
  return (
    <Notice>
      <div className="notice__text">
        <h2 className="notice__title">{title}</h2>
        {text}
      </div>
      <Link to={to} className="btn btn--primary">{cta}</Link>
    </Notice>
  )
}

export function Overview() {
  const { t } = useTranslation()
  const fmtIn = useMoney()
  const snapshotQuery = useSnapshot()
  const snapshot = snapshotQuery.data
  const parts = useClientModules()
  const { setup } = useAuth()
  const canRunSetup = useCanRunSetup()
  const canEdit = useCan('edit')
  const demo = useAuth().mode === 'demo'
  const phone = useMedia(PHONE)
  const [owner, setOwner] = useState<string | null>(null)
  const [preset, setPreset] = useState<CapitalHistoryPreset>('12m')

  if (snapshotQuery.isLoading) return <PageSkeleton />
  if (snapshotQuery.error || !snapshot) return <PageError onRetry={() => void snapshotQuery.refetch()} retrying={snapshotQuery.isFetching} />

  // the cards are the family's: one person's Overview has none of them
  const cardsAt = (placement: 'family' | 'beside') => (owner === null ? parts : []).flatMap(p => p.overview?.cards ?? [])
    .filter(c => c.placement === placement && (!c.visible || c.visible(snapshot)))
    .sort((a, b) => a.order - b.order)
    .map(c => createElement(c.Card, { key: c.order }))
  const yearHref = (year: number) => parts.map(p => p.overview?.yearHref?.(snapshot, year)).find(Boolean) ?? null
  const requested = new URLSearchParams(window.location.search).get('month') ?? ''
  const resultMonth = MONTH_RE.test(requested) ? requested : null

  const month = snapshot.asOf.capitalDate && monthOf(snapshot.asOf.capitalDate)
  const milestone = month && owner === null && resultMonth !== month && snapshot.milestones.find(m => m.month === month && m.headline && m.announced)

  const spending = <SpendingRoomCard snapshot={snapshot} owner={owner} />
  const payments = <NextPayments snapshot={snapshot} owner={owner} />

  return (
    <div className="family-overview">
      {resultMonth && <ClosedMonthResult month={resultMonth} snapshot={snapshot} yearHref={yearHref} />}
      {setup === 'skipped' && canRunSetup && (
        <OverviewNotice title={t('pages.overview.setupSkipped')} text={t('pages.overview.setupSkippedText')} to="/setup" cta={t('pages.overview.setupCta')} />
      )}
      {setup !== null && setup !== 'done' && !canRunSetup && <p className="note mb-2">{t('pages.overview.setupPending')}</p>}

      {snapshot.history.length ? (
        <CapitalSummary snapshot={snapshot} owner={owner} setOwner={setOwner} preset={preset} setPreset={setPreset} />
      ) : canEdit && !(setup === 'skipped' && canRunSetup) ? (
        <OverviewNotice title={t('pages.overview.firstAccounts')} to="/close" cta={t('pages.overview.firstAccountsCta')}
          text={!demo && <Trans i18nKey="pages.overview.importOld" components={{ import: <Link to="/settings/data" className="link-accent" /> }} />} />
      ) : <Card><p className="empty empty--tile">{t('pages.netWorth.empty')}</p></Card>}
      {milestone && <p className="note">{milestoneText(t, milestone, fmtIn)}</p>}
      {/* on a phone what can be spent comes before the month's long review */}
      {phone && spending}
      <div className="overview-pair">
        {owner === null && <div className="overview-pair__side"><HouseholdReview snapshot={snapshot} />{payments}</div>}
        <div className="overview-pair__side">
          {!phone && spending}
          {cardsAt('beside')}
          {owner !== null && payments}
        </div>
      </div>
      {cardsAt('family')}
    </div>
  )
}
