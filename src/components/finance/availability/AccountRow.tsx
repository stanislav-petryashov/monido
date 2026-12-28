import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { AccountValue } from '../../../domain/types'
import { accountParts, type aggregateAvailability, type AvailabilityAssessment } from '../../../domain/availability'
import { classLabel, fmtInMonth } from '../../../lib/formatters'
import { Chip } from '../../ui/Chip'
import { OwnerAvatar } from '../../ui/OwnerAvatar'
import type { SemanticColor } from '../../ui/types'
import { MetaList } from '../../ui/MetaList'
import { useSeveralCurrencies } from '../../../lib/useFinanceData'

type Status = ReturnType<typeof aggregateAvailability>['accounts'][number]['status']
type Shown = Status | 'unavailable' | 'assumed'
const CHIP: Record<Shown, SemanticColor> = { confirmed: 'success', assumed: 'success', unavailable: 'secondary', negative: 'secondary', unknown: 'warning', stale: 'warning', missingFx: 'warning', invalid: 'warning' }
const EARMARKS = ['reserve', 'goals', 'commitments'] as const

interface AccountRowProps {
  account: AccountValue
  assessment?: AvailabilityAssessment
  status: Status
  /** Counted as available without a confirmation (a bank account with nothing set aside) */
  assumed: boolean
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
 * An account of the month: the owner, name and «owner, type, currency», what the balance and the chip do not say in
 * a caption (how much is set aside, what last month's answer was), the balance in its currency, the status
 * chip and the action.
 */
export function AccountRow({ account, assessment, status, assumed, month, members, money, onAction, open, children }: AccountRowProps) {
  const { t } = useTranslation()
  const several = useSeveralCurrencies()
  const confirmed = status === 'confirmed' || status === 'missingFx'
  // last month's answer is not this month's: the row asks again; a balance changed after this month's answer says so
  const shown: Shown = status === 'confirmed' && !assessment!.available ? 'unavailable' : status === 'confirmed' && assumed ? 'assumed' : status === 'stale' && assessment!.month !== month ? 'unknown' : status
  const parts = confirmed ? accountParts(account, assessment) : null
  const caption = status === 'negative' ? t('availability.captionNegative')
    : status === 'missingFx' ? t('availability.captionMissingFx')
    : status === 'invalid' ? t('availability.captionInvalid')
    : confirmed ? !!parts && parts.setAside > 0
      && t('availability.captionKeep', { amount: money(parts.setAside, account.currency), why: EARMARKS.filter(k => parts[k] > 0).map(k => t(`availability.${k}`).toLocaleLowerCase()).join(', ') })
    : !assessment ? null
    : assessment.available ? t('availability.captionBefore', { month: fmtInMonth(assessment.month), amount: money(accountParts(account, assessment)!.setAside, assessment.currency) })
    : t('availability.captionBeforeUnavailable', { month: fmtInMonth(assessment.month) })
  return <li className="avail-row" aria-label={account.name}>
    {account.member ? <OwnerAvatar member={account.member} members={members} /> : <span className="lane__avatar" aria-hidden="true" />}
    <div className="avail-row__who">
      <div className="avail-row__name">{account.name}</div>
      <div className="avail-row__meta"><MetaList items={[account.member, classLabel(account.class), several && account.currency]} /></div>
    </div>
    <div className="avail-row__caption">{caption}</div>
    <div className="avail-row__bal">
      <span className="num">{money(account.value, account.currency)}</span>
      <Chip color={CHIP[shown]}>{t(`availability.status.${shown}`)}</Chip>
    </div>
    {onAction ? <button type="button" className={`btn ${confirmed ? 'btn--quiet' : 'btn--ghost'} avail-row__act`} aria-expanded={open} onClick={onAction}
      aria-label={t(confirmed ? 'availability.changeName' : 'availability.answerName', { name: account.name })}>{t(confirmed ? 'availability.change' : 'availability.answer')}</button>
      : <span className="avail-row__act" />}
    {children}
  </li>
}
