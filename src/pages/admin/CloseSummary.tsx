import { Fragment, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { DisclosureChevron } from '../../components/ui/DisclosureChevron'
import { FigureMeter } from '../../components/ui/FigureMeter'
import { useDisclosure } from '../../components/ui/usePopover'
import type { AccountKey } from '../../domain/accounts'
import type { MonthCloseState } from '../../domain/api'
import { fmtNum, fmtPct } from '../../lib/formatters'
import { useMoney, usePrivacy } from '../../lib/privacy'

/** The accounts named as left; the next ones take their place as these are filled */
const NAMED = 6

/** How far the filling is: the share, the count and a bar */
function CloseMeter({ filled, total }: { filled: number; total: number }) {
  const { t } = useTranslation()
  const label = t('data.close.filledShare', { filled: fmtNum(filled, 0), count: total })
  // rounded down, but not to zero: 100% only once every account is in
  const pct = Math.max(filled > 0 ? 1 : 0, Math.floor(filled / total * 100))
  return <FigureMeter value={fmtPct(pct, { digits: 0 })} label={label} pct={pct} />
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

function useLeft({ left, onJump }: Pick<CloseSummaryProps, 'left' | 'onJump'>) {
  const { t } = useTranslation()
  const items = left.slice(0, NAMED).map(({ key, label }) => ({
    key, node: onJump ? <button type="button" className="link-button" onClick={() => onJump(key)}>{label}</button> : label,
  }))
  const more = left.length > NAMED ? t('data.close.missingMore', { count: left.length - NAMED }) : null
  return { items, more }
}

/** Beside the accounts: how much is filled in, what is left, what the month added, and the close. It stays in view while the accounts scroll. */
export function CloseSide(props: CloseSummaryProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const money = useMoney()
  const { filled, total, totals, since, status, actions } = props
  const { items, more } = useLeft(props)
  const changes = since === null ? [] : totals.filter(x => x.balanceChange !== 0)
  return (
    <aside className="side-split__side close-side" aria-label={t('data.close.totalsLabel')}>
      <div className="side-split__body">
        <CloseMeter filled={filled} total={total} />
        {items.length > 0 && <div>
          <h3 className="side-split__title">{t('data.close.left')}</h3>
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

/** The same on a narrow screen, one row at the foot of the page: the progress along its top edge, the count that opens the accounts left, the close */
export function CloseBar({ filled, total, left, onJump, status, actions }: CloseSummaryProps) {
  const { t } = useTranslation()
  const { open, setOpen, rootRef, panelId, triggerRef, triggerProps } = useDisclosure()
  const figure = <>{t('data.close.filledFigure', { filled: fmtNum(filled, 0), count: fmtNum(total, 0) })}{' '}<span className="sr-only">{t('data.close.filledLabel', { count: total })}</span></>
  return (
    <div className="close-bar" role="region" aria-label={t('data.close.totalsLabel')}>
      <span className="close-bar__progress" aria-hidden="true"><span className="progress-track"><i style={{ width: `${filled / total * 100}%` }} /></span></span>
      <div className="close-bar__count" ref={rootRef}>
        {left.length === 0 ? figure : <button type="button" ref={triggerRef} className="close-bar__toggle" {...triggerProps}>{figure}<DisclosureChevron /></button>}
        {open && left.length > 0 && (
          <div id={panelId} className="floating-surface close-bar__left" role="group" aria-label={t('data.close.left')}>
            {left.map(({ key, label }) => onJump
              ? <button key={key} type="button" className="row-menu__item" onClick={() => { setOpen(false); onJump(key) }}>{label}</button>
              : <span key={key}>{label}</span>)}
          </div>
        )}
      </div>
      {actions}
      {status}
    </div>
  )
}
