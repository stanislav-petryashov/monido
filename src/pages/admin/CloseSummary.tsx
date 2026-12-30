import { Fragment, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ProgressTrack } from '../../components/ui/ProgressTrack'
import type { AccountKey } from '../../domain/accounts'
import type { MonthCloseState } from '../../domain/api'
import { fmtNum, fmtPct } from '../../lib/formatters'
import { useMoney, usePrivacy } from '../../lib/privacy'

/** The accounts named as left; the next ones take their place as these are filled */
const NAMED = 6
const NAMED_IN_BAR = 2

/** How far the filling is: the share, the count and a bar */
export function CloseMeter({ filled, total }: { filled: number; total: number }) {
  const { t } = useTranslation()
  const label = t('data.close.filledShare', { filled: fmtNum(filled, 0), count: total })
  // rounded down, but not to zero: 100% only once every account is in
  const pct = Math.max(filled > 0 ? 1 : 0, Math.floor(filled / total * 100))
  return (
    <div className="close-meter">
      <span className="close-meter__value">{fmtPct(pct, { digits: 0 })}</span>
      <span className="close-meter__label">{label}</span>
      <ProgressTrack pct={pct} label={label} size="tall" />
    </div>
  )
}

interface CloseSummaryProps {
  filled: number
  total: number
  /** The accounts still to fill in; a press puts the cursor in the account's field */
  left: { key: AccountKey; label: string }[]
  onJump?: (key: AccountKey) => void
  totals: MonthCloseState['totals']
  /** "since October" in the language's own case; null: no earlier month to compare with */
  since: string | null
  /** The save state and why the close is off */
  status: ReactNode
  actions: ReactNode
}

function useLeft({ left, onJump }: Pick<CloseSummaryProps, 'left' | 'onJump'>, limit: number) {
  const { t } = useTranslation()
  const items = left.slice(0, limit).map(({ key, label }) => ({
    key, node: onJump ? <button type="button" className="link-button" onClick={() => onJump(key)}>{label}</button> : label,
  }))
  const more = left.length > limit ? t('data.close.missingMore', { count: left.length - limit }) : null
  return { items, more }
}

/** Beside the accounts: how much is filled in, what is left, what the month added, and the close. It stays in view while the accounts scroll. */
export function CloseSide(props: CloseSummaryProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const money = useMoney()
  const { filled, total, totals, since, status, actions } = props
  const { items, more } = useLeft(props, NAMED)
  const changes = since === null ? [] : totals.filter(x => x.balanceChange !== 0)
  return (
    <aside className="close-side" aria-label={t('data.close.totalsLabel')}>
      <div className="close-side__body">
        <CloseMeter filled={filled} total={total} />
        {items.length > 0 && <div>
          <h3 className="close-side__title">{t('data.close.left')}</h3>
          <ul className="close-side__left">
            {items.map(({ key, node }) => <li key={key}>{node}</li>)}
            {more && <li>{more}</li>}
          </ul>
        </div>}
        {changes.length > 0 && <dl className="close-side__change">
          {changes.map(({ currency, balanceChange }) => <Fragment key={currency}>
            <dt>{t(hidden || balanceChange > 0 ? 'data.close.grew' : 'data.close.shrank', { month: since })}</dt>
            <dd>{!hidden && balanceChange > 0 && '+'}{money(balanceChange, currency)}</dd>
          </Fragment>)}
        </dl>}
        {actions}
        {status}
      </div>
    </aside>
  )
}

/** The same on a narrow screen, where the share stands above the accounts: a bar floating at the foot of the page */
export function CloseBar(props: CloseSummaryProps) {
  const { t } = useTranslation()
  const { filled, total, status, actions } = props
  const { items, more } = useLeft(props, NAMED_IN_BAR)
  return (
    <div className="close-bar" role="region" aria-label={t('data.close.totalsLabel')}>
      <div className="close-bar__fig">
        <span className="close-bar__value">{t('data.close.filledFigure', { filled: fmtNum(filled, 0), count: fmtNum(total, 0) })}</span>
        <span className="close-bar__label">{t('data.close.filledLabel', { count: total })}</span>
      </div>
      {actions}
      <div className="close-bar__body">
        {items.length > 0 && <p className="close-bar__left">
          {t('data.close.left')}: {items.map(({ key, node }, i) => <Fragment key={key}>{i > 0 && ', '}{node}</Fragment>)}{more && ` ${more}`}
        </p>}
        {status}
      </div>
    </div>
  )
}
