import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { AccountValue } from '../../../domain/types'
import { accountParts, type AvailabilityAssessment } from '../../../domain/availability'
import { Notice } from '../../ui/Notice'
import { SETTLE_MS } from './settle'

interface AskAgainProps {
  account: AccountValue
  answer: AvailabilityAssessment
  /** Put here by the previous account's answer, under the pointer that has just given it */
  chained: boolean
  pending: boolean
  error: Error | null
  money: (value: number, currency?: string) => string
  onSame: () => void
  onChange: () => void
}

/** Whether an answer of half a year ago still holds: said again as it is, or changed in the account's editor. Nothing waits for it. */
export function AskAgain({ account, answer, chained, pending, error, money, onSame, onChange }: AskAgainProps) {
  const { t } = useTranslation()
  const settled = useRef(!chained)
  useEffect(() => {
    const timer = setTimeout(() => { settled.current = true }, SETTLE_MS)
    return () => clearTimeout(timer)
  }, [])
  const setAside = accountParts(account, answer)?.setAside ?? 0
  const said = !answer.available ? 'unavailable' : setAside > 0 ? 'keep' : 'available'
  return <Notice tone="info">
    {t(`availability.askAgain.${said}`, { month: answer.month, name: account.name, amount: money(setAside, account.currency) })}
    <span className="avail-ask">
      <button type="button" className="btn btn--ghost" disabled={pending} onClick={() => { if (settled.current) onSame() }}>{t('availability.askAgain.same')}</button>
      <button type="button" className="btn btn--quiet" disabled={pending} onClick={onChange}>{t('availability.askAgain.change')}</button>
    </span>
    {error && <span role="alert" className="avail-ask">{error.message}</span>}
  </Notice>
}
