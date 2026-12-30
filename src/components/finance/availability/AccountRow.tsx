import { ownerName } from '../../../lib/ownerName'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AccountValue } from '../../../domain/types'
import { accountParts, type aggregateAvailability, type AvailabilityAssessment } from '../../../domain/availability'
import { classLabel } from '../../../lib/formatters'
import { Chip } from '../../ui/Chip'
import { OwnerAvatar } from '../../ui/OwnerAvatar'
import type { SemanticColor } from '../../ui/types'
import { MetaList } from '../../ui/MetaList'
import { useSeveralCurrencies } from '../../../lib/useFinanceData'

type Status = ReturnType<typeof aggregateAvailability>['accounts'][number]['status']
/** What the chip says: a confirmed account has none */
type Shown = Exclude<Status, 'confirmed'> | 'unavailable'
const CHIP: Record<Shown, SemanticColor> = { unavailable: 'secondary', negative: 'secondary', unknown: 'warning', missingFx: 'warning', invalid: 'warning' }
const EARMARKS = ['reserve', 'goals', 'commitments'] as const

interface AccountRowProps {
  account: AccountValue
  assessment?: AvailabilityAssessment
  status: Status
  /** From this month the answer is asked about again; null — there is none to ask about */
  askAgain: string | null
  month: string
  members: string[]
  money: (value: number, currency?: string) => string
  /** Opens or closes the editor; undefined — no action (a viewer, privacy mode, a negative balance) */
  onAction?: () => void
  open: boolean
  /** The editor, under the row while it is open */
  children?: ReactNode
}

/**
 * An account of the month: the owner, name and «owner, type (not for a bank account), currency», what the balance and the chip do not say in
 * a caption (how much is set aside, when the family said so), the balance in its currency, a chip
 * when something is wrong or the money is not available, and the action.
 */
export function AccountRow({ account, assessment, status, askAgain, month, members, money, onAction, open, children }: AccountRowProps) {
  const { t } = useTranslation()
  const several = useSeveralCurrencies()
  const confirmed = status === 'confirmed' || status === 'missingFx'
  const shown: Shown | null = status === 'confirmed' ? (assessment!.available ? null : 'unavailable') : status
  const parts = confirmed ? accountParts(account, assessment) : null
  const action = !confirmed ? 'answer' : parts && parts.setAside === 0 ? 'setAside' : 'change'
  const caption = status === 'negative' ? t(account.class === 'bank' ? 'availability.captionNegative' : 'availability.captionNegativeOther')
    : status === 'missingFx' ? t('availability.captionMissingFx')
    : status === 'invalid' ? t('availability.captionInvalid')
    : confirmed ? [
      !!parts && parts.setAside > 0
        && t('availability.captionKeep', { amount: money(parts.setAside, account.currency), why: EARMARKS.filter(k => parts[k] > 0).map(k => t(`availability.${k}`).toLocaleLowerCase()).join(', ') }),
      askAgain && t(askAgain > month ? 'availability.captionAnswer' : 'availability.captionAnswered', { month: assessment!.month, again: askAgain }),
    ].filter(Boolean)
    : null
  return <li className="avail-row" aria-label={account.name}>
    {account.member ? <OwnerAvatar member={account.member} members={members} /> : <span className="lane__avatar" aria-hidden="true" />}
    <div className="avail-row__who">
      <div className="avail-row__name">{account.name}</div>
      <div className="avail-row__meta"><MetaList items={[ownerName(account.member), account.class !== 'bank' && classLabel(account.class), several && account.currency]} /></div>
    </div>
    <div className="avail-row__caption">{Array.isArray(caption) ? caption.length > 0 && <MetaList items={caption} /> : caption}</div>
    <div className="avail-row__bal">
      <span className="num">{money(account.value, account.currency)}</span>
      {shown && <Chip color={CHIP[shown]}>{t(shown === 'invalid' ? 'availability.overAllocated' : `availability.status.${shown}`)}</Chip>}
    </div>
    {onAction ? <button type="button" className={`btn ${confirmed ? 'btn--quiet' : 'btn--ghost'} avail-row__act`} aria-expanded={open} onClick={onAction}
      aria-label={t(`availability.${action}Name`, { name: account.name })}>{t(`availability.${action}`)}</button>
      : <span className="avail-row__act" />}
    {children}
  </li>
}
