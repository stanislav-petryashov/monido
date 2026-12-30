import { ownerName } from '../../../lib/ownerName'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AccountValue } from '../../../domain/types'
import { accountParts, type aggregateAvailability, type AvailabilityAssessment } from '../../../domain/availability'
import { DoneMark } from '../../ui/DoneMark'
import { MetaList } from '../../ui/MetaList'

type Status = ReturnType<typeof aggregateAvailability>['accounts'][number]['status']
const EARMARKS = ['reserve', 'goals', 'commitments'] as const

interface AccountRowProps {
  account: AccountValue
  assessment?: AvailabilityAssessment
  status: Status
  /** From this month the answer is asked about again; null — there is none to ask about */
  askAgain: string | null
  month: string
  baseCurrency: string
  money: (value: number, currency?: string) => string
  /** Opens or closes the editor; undefined — no action (a viewer, privacy mode, a negative balance) */
  onAction?: () => void
  open: boolean
  /** The editor, under the row while it is open */
  children?: ReactNode
}

/**
 * An account of the month: a tick once it is counted, the name, the owner with the balance in the account's own currency when it is not
 * the page's, how much is set aside and when the family said so; on the right the amount and the action. An account that waits for an
 * answer says so in the action itself.
 */
export function AccountRow({ account, assessment, status, askAgain, month, baseCurrency, money, onAction, open, children }: AccountRowProps) {
  const { t } = useTranslation()
  const confirmed = status === 'confirmed' || status === 'missingFx'
  const parts = confirmed ? accountParts(account, assessment) : null
  const action = !confirmed ? 'answer' : parts && parts.setAside === 0 ? 'setAside' : 'change'
  const state = status === 'invalid' ? t('availability.overAllocated')
    : status === 'confirmed' ? (assessment!.available ? null : t('availability.status.unavailable')) : t(`availability.status.${status}`)
  const waits = status === 'unknown' || status === 'invalid'
  const caption = status === 'negative' ? [t(account.class === 'bank' ? 'availability.captionNegative' : 'availability.captionNegativeOther')]
    : status === 'missingFx' ? [t('availability.captionMissingFx')]
    : status === 'invalid' ? [t('availability.captionInvalid')]
    : [
      !!parts && parts.setAside > 0
        && t('availability.captionKeep', { amount: money(parts.setAside, account.currency), why: EARMARKS.filter(k => parts[k] > 0).map(k => t(`availability.${k}`).toLocaleLowerCase()).join(', ') }),
      askAgain && t(askAgain > month ? 'availability.captionAnswer' : 'availability.captionAnswered', { month: assessment!.month, again: askAgain }),
    ].filter(Boolean)
  const own = account.currency !== baseCurrency && account.valueBase !== null
  return <li aria-label={account.name}>
    <div className="row-list__row">
      <DoneMark done={status === 'confirmed' || (status === 'negative' && account.class === 'bank')} label={t('availability.counted')} />
      <div className="row-list__text">
        <strong>{account.name}</strong>
        <span className="note"><MetaList items={[ownerName(account.member), own && money(account.value, account.currency)]} /></span>
        {caption.length > 0 && <span className="note avail-row__caption"><MetaList items={caption} /></span>}
      </div>
      <div className="row-list__value avail-row__value">
        {account.valueBase === null ? money(account.value, account.currency) : money(account.valueBase, baseCurrency)}
        {state && !(waits && onAction) && <span className={`note${status === 'confirmed' || status === 'negative' ? '' : ' avail-row__waits'}`}>{state}</span>}
        {onAction && <button type="button" className={`link-button avail-row__act${waits ? ' avail-row__waits' : ''}`} aria-expanded={open} onClick={onAction}
          aria-label={t(`availability.${action}Name`, { name: account.name }) + (waits ? `, ${state}` : '')}>{waits ? state : t(`availability.${action}`)}</button>}
      </div>
    </div>
    {children}
  </li>
}
