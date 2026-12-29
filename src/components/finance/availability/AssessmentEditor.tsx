import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { AccountValue } from '../../../domain/types'
import { accountParts, validAssessment, type AvailabilityAssessment } from '../../../domain/availability'
import { fmtDayYear } from '../../../lib/formatters'
import { amountText, parseAmount } from '../../../pages/admin/amount'
import { NumberInput } from '../../../pages/admin/ui/NumberInput'
import { SegmentedPills } from '../../ui/SegmentedPills'
import { useSeveralCurrencies } from '../../../lib/useFinanceData'
// the fields' own look (.admin-input, its hint and error lines) lives with the Records screens' forms
import '../../../styles/admin.css'
import { SETTLE_MS } from './settle'

const FIELDS = ['reserve', 'goals', 'commitments'] as const
type Amounts = Record<typeof FIELDS[number], string>

interface AssessmentEditorProps {
  account: AccountValue
  /** The answer in force: what the form starts from */
  prior?: AvailabilityAssessment
  month: string
  /** The balances' day ('YYYY-MM-DD') */
  balanceDate: string
  pending: boolean
  error: Error | null
  money: (value: number, currency?: string) => string
  onSave: (assessment: AvailabilityAssessment) => void
  onCancel: () => void
  /** Opened by the previous account's save, under the pointer that has just confirmed it */
  chained?: boolean
  /** Whether the input differs from what the editor opened with */
  onDirty: (dirty: boolean) => void
}

/**
 * The answer about one account in its row, in the account's currency: available at once or not, then the three
 * earmarks and the free rest, live. An empty field is zero. Takes the focus when it opens.
 */
export function AssessmentEditor({ account, prior, month, balanceDate, pending, error, money, onSave, onCancel, onDirty, chained = false }: AssessmentEditorProps) {
  const { t } = useTranslation()
  const several = useSeveralCurrencies()
  const ref = useRef<HTMLFormElement>(null)
  const settled = useRef(!chained)
  const textOf = (a: AvailabilityAssessment | undefined) => Object.fromEntries(FIELDS.map(f => [f, a?.[f] ? amountText(a[f]) : ''])) as Amounts
  // a bank account is money at hand until told otherwise; the other kinds start as not available
  const [initial] = useState(() => ({ available: prior?.available ?? account.class === 'bank', amounts: textOf(prior) }))
  const [available, setAvailable] = useState(initial.available)
  const [amounts, setAmounts] = useState(initial.amounts)
  const dirty = available !== initial.available || FIELDS.some(f => amounts[f] !== initial.amounts[f])
  useEffect(() => { onDirty(dirty) }, [dirty, onDirty])
  useEffect(() => {
    const timer = setTimeout(() => { settled.current = true }, SETTLE_MS)
    return () => clearTimeout(timer)
  }, [])
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest' })
    ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus()
  }, [])

  const parsed = Object.fromEntries(FIELDS.map(f => [f, parseAmount(amounts[f])])) as Record<typeof FIELDS[number], ReturnType<typeof parseAmount>>
  const unread = available && FIELDS.some(f => parsed[f].invalid)
  const assessment: AvailabilityAssessment = { month, name: account.name, member: account.member, currency: account.currency, balance: account.value, available,
    ...Object.fromEntries(FIELDS.map(f => [f, available ? parsed[f].value ?? 0 : 0])) as Record<typeof FIELDS[number], number> }
  const valid = !unread && validAssessment(assessment)
  const free = accountParts(account, assessment)?.free ?? 0
  function submit(event: FormEvent) {
    event.preventDefault()
    // a double click on the previous account's button must not confirm this one
    if (valid && !pending && settled.current) onSave(assessment)
  }

  return <form ref={ref} className="avail-ed" aria-label={t('availability.answerName', { name: account.name })} onSubmit={submit}>
    <SegmentedPills items={['available', 'unavailable'] as const} active={available ? 'available' : 'unavailable'} ariaLabel={t('availability.switchLabel')}
      label={item => t(item === 'available' ? 'availability.availableNow' : 'availability.notAvailable')} onSelect={item => setAvailable(item === 'available')} />
    {available && <div className="avail-ed__fields">
      {FIELDS.map(f => <label key={f} className="avail-ed__field"><span>{t(`availability.${f}`)}</span>
        <NumberInput label={several ? `${t(`availability.${f}`)} (${account.currency})` : t(`availability.${f}`)} value={amounts[f]} onChange={text => setAmounts(a => ({ ...a, [f]: text }))} decimals={2} guessThousands
          invalid={parsed[f].invalid} placeholder="0" />
      </label>)}
      <div className={`avail-ed__left${free < 0 ? ' is-bad' : ''}`} aria-live="polite">
        {t('availability.freeOnAccount')}<b className="num">{money(free, account.currency)}</b>{free < 0 ? t('availability.overAllocated') : t('availability.ofBalance', { amount: money(account.value, account.currency) })}
      </div>
    </div>}
    {error && <p role="alert" className="avail-ed__error">{error.message}</p>}
    <div className="avail-ed__acts">
      <span className="note note--help">{t('availability.balanceOn', { date: fmtDayYear(balanceDate), amount: money(account.value, account.currency) })}</span>
      <button type="button" className="btn btn--quiet" onClick={onCancel}>{t('common.cancel')}</button>
      <button type="submit" className="btn btn--primary" disabled={!valid || pending}>{t('data.common.save')}</button>
    </div>
  </form>
}

