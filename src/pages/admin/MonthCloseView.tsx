import { ownerName } from '../../lib/ownerName'
import { holdFocus } from '../../lib/pageFocus'
import { Fragment, useCallback, useEffect, useEffectEvent, useId, useRef, useState, type FocusEvent, type ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { IconArrowLeft, IconCheck } from '@tabler/icons-react'
import { accountKey, tracksTransfers, type AccountKey } from '../../domain/accounts'
import { gapOf, isMonthChange } from '../../domain/capitalChange'
import { monthEnd, monthOf, shiftMonth } from '../../domain/dates'
import { balanceCheck, isMaterialGap, type DraftRow } from '../../domain/monthClose'
import type { FinanceSnapshot } from '../../domain/types'
import { partialCapitalMonths } from '../../domain/overviewBlocks'
import { currentLanguage } from '../../i18n/client'
import { problemText } from '../../i18n/core'
import { capitalize, classLabel, fmtCurrency, fmtDay, fmtInMonth, fmtMoney, fmtMonth, fmtMonthName, fmtNum, fmtPct } from '../../lib/formatters'
import { useConfirm, useToast } from '../../lib/notifyState'
import { signed } from '../../lib/pageHelpers'
import { PRIVACY_MASK, useMoney, usePrivacy } from '../../lib/privacy'
import { useUnsavedChanges } from '../../lib/useUnsavedChanges'
import { setQueryParams } from '../../lib/queryAddress'
import { usePageTitle } from '../../lib/pageTitle'
import { useCan } from '../../lib/rights'
import { PHONE, useMedia } from '../../lib/media'
import { useSnapshot, useSeveralCurrencies } from '../../lib/useFinanceData'
import { Avatar } from '../../components/ui/Avatar'
import { Link } from '../../components/ui/Link'
import { Skeleton } from '../../components/ui/Skeleton'
import { MetaList } from '../../components/ui/MetaList'
import { ViewOnlyNote } from '../../components/ui/ViewOnlyNote'
import { AllocationEditor } from '../../modules/cashflow/AllocationEditor'
import { useAllocations } from '../../modules/cashflow/useAllocations'
import { AccountForm, type AccountFormValues } from './AccountForm'
import { LoadingScreen } from './ui/LoadingScreen'
import { RowMenu } from './ui/RowMenu'
import { amountText, compactHint, parseAmount } from './amount'
import { NumberInput } from './ui/NumberInput'
import { draftAccountOrError, loanFieldId, useMonthClose } from './useMonthClose'
import { DisclosureChevron } from '../../components/ui/DisclosureChevron'
import { Disclosure } from '../../components/ui/Disclosure'
import { DoneMark } from '../../components/ui/DoneMark'
import { CloseCheck } from './CloseCheck'
import { CloseOwnerGroup } from './CloseOwnerGroup'
import { CloseProgress } from './CloseProgress'
import { CloseBar, CloseSide } from './CloseSummary'
import { PageAction } from './ui/PageAction'
import { StatementDialog } from './StatementDialog'
import { useMonthCloseAnnouncement } from './useMonthCloseAnnouncement'
import { CatchUpGrid } from './CatchUpGrid'
import { PageError } from '../../components/PageError'
import { ApiError } from '../../lib/api'
import { useClientModules } from '../../modules/client'
import { useCatchUp } from './useCatchUp'
import { rowIcon } from '../overview/rowIcons'
import { closeColumns, loanInputId, rowFilled, rowInputId, rowLabel } from './closeRows'

/** Below this the summary leaves the side of the accounts for a bar at the foot of the page */
const BESIDE = '(max-width: 1359px)'

/** A flow above zero: there is something to break down by category */
const hasFlow = (r: DraftRow) => [r.active, r.passive, r.expense].some(v => (v ?? 0) > 0)

/** Puts the cursor in a field and brings it to the middle of the screen, clear of the floating bar */
function jumpTo(id: string) {
  const field = document.getElementById(id)
  field?.focus({ preventScroll: true })
  field?.scrollIntoView?.({ block: 'center' })
}

/** One line of the obstacles card: its text, with the account's name as a link to the account's fields where there is one */
interface Obstacle { id: string; line: ReactNode }

const withSign = (n: number) => (n > 0 ? `+${fmtMoney(n)}` : fmtMoney(n))

interface AmountProps {
  label: string
  /** The field's id: a row's first field is what the progress card's segment jumps to */
  id?: string
  value: number | null
  /** Negative where it is not allowed: the field is marked like an unreadable one */
  wrong: boolean
  /** A negative value is allowed (the balance): a mouse keeps the keyboard with a minus, a touchscreen gets the ± button */
  signed: boolean
  /** The account's currency: a large amount is repeated under the field in short */
  currency: string
  /** For the balance: last month's balance and that month — the difference and a likely typo are said under the field */
  previous?: { value: number; month: string }
  /** The row is started and this field is still empty: said to a screen reader; on the screen the row's empty circle says it */
  missing?: boolean
  /** For a loan's payment: the schedule's own figure, said under the field once the amount differs from it */
  scheduled?: number
  /** For a flow: last closed month's figure, said under the empty field; a steady one is offered by a button (flowHintsFor) */
  suggestion?: { value: number; month: string; steady: boolean }
  /** The list of what blocks closing: a marked field points at it, where its problem is said in words */
  problemsId: string
  onChange: (value: number | null, invalid: boolean) => void
}

/**
 * An amount field, a NumberInput (grouped as typed, two decimals, the ± on a touchscreen) without its own error line: the
 * problem is said in the list of what blocks closing. It keeps its own canonical text, so
 * "9500." does not lose its dot mid-typing, and takes a value from outside ("No activity", a server answer) unless it
 * equals what was typed. Under the balance: the difference from last month and, once the field is left, a warning when a
 * zero or the sign looks wrong (never a blocker); under a flow, or a balance with nothing to compare, a large amount in
 * short; under a loan's payment, the scheduled one when it differs.
 */
function Amount({ id, label, value, wrong, signed, currency, previous, missing = false, scheduled, suggestion, problemsId, onChange }: AmountProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const currencyId = useId()
  const warningId = useId()
  const missingId = useId()
  const [text, setText] = useState(amountText(value))
  const [seen, setSeen] = useState(value)
  // being typed: a warning waits until the field is left, so "4", "41", "412"… do not each cry "check the zeros"
  const [editing, setEditing] = useState(false)
  // the value came from outside — show it unless it equals what was typed
  if (value !== seen) {
    setSeen(value)
    if (parseAmount(text).value !== value) setText(amountText(value))
  }
  const typed = (next: string) => {
    setText(next)
    setEditing(true)
    const parsed = parseAmount(next)
    onChange(parsed.value, parsed.invalid)
  }
  const { value: amount, invalid } = parseAmount(text)
  const marked = wrong || invalid
  // text that is not a number is said in the list of what blocks closing, not as "not filled"
  const unfilled = missing && !invalid
  let line = compactHint(amount, currency, hidden)
  // a zero is not offered: an empty flow beside a typed one closes as zero, and "None" sets all three
  const offered = suggestion?.value && amount === null && !invalid ? suggestion : undefined
  const offeredFigure = offered && (hidden ? PRIVACY_MASK : fmtMoney(offered.value))
  if (scheduled !== undefined) line = amount === scheduled ? undefined : t('monthClose.loans.scheduled', { amount: hidden ? PRIVACY_MASK : fmtMoney(scheduled) })
  if (offered) line = t('data.close.lastFlow', { inMonth: fmtInMonth(offered.month), value: offeredFigure })
  // accepting a suggestion is typing it: the same draft edit, saved the same way
  const use = (v: number) => {
    setText(amountText(v))
    setSeen(v)
    onChange(v, false)
  }
  let warning: string | null = null
  if (previous && amount !== null) {
    const check = balanceCheck(amount, previous.value)
    const month = fmtInMonth(previous.month)
    line = hidden ? undefined : t('data.close.diff', { value: withSign(check.diff) })
    if (!editing && check.warning === 'sign') warning = t('data.close.checkSign', { month })
    if (!editing && check.warning === 'magnitude') {
      const key = Math.abs(amount) > Math.abs(previous.value) ? 'data.close.checkMagnitude' : 'data.close.checkMagnitudeLess'
      warning = t(key, { count: check.times, times: fmtNum(check.times, 0), month })
    }
  }
  return (
    <>
      {/* the problem is said in the list of what blocks closing, not in a line under the field */}
      <span className="sr-only" id={currencyId}>{currency}</span>
      <NumberInput id={id} prefix={currency} label={label} value={text} onChange={typed} decimals={2} signed={signed} guessThousands selectOnFocus hint={line}
        invalid={marked} errorLine={false} onBlur={() => setEditing(false)}
        describedBy={[currencyId, warning ? warningId : '', unfilled ? missingId : '', marked ? problemsId : ''].filter(Boolean).join(' ') || undefined} />
      {offered?.steady && (
        <div className="field__hint">
          <button type="button" className="link-button" aria-label={t('data.close.useValueFor', { value: offeredFigure, field: label })} onClick={() => use(offered.value)}>
            {t('data.close.useValue', { value: offeredFigure })}
          </button>
        </div>
      )}
      {unfilled && <div id={missingId} className="sr-only">{t('data.close.fieldMissing')}</div>}
      {warning && <div id={warningId} className="field__hint close-check">{warning}</div>}
    </>
  )
}

/** The closed month's net worth and its change, from the snapshot as it is after the close */
function ClosedNetWorth({ month }: { month: string }) {
  const { t } = useTranslation()
  const money = useMoney()
  const { data, isFetching, isError } = useSnapshot()
  // the snapshot in the cache is from before the close: an old figure for a month closed again
  if (isFetching) return <Skeleton width={220} height={62} />
  const capital = isError ? undefined : data?.history.find(p => monthOf(p.date) === month)
  if (!data || !capital || partialCapitalMonths(data).has(month)) return null
  const fmt = (n: number) => money(n, data.baseCurrency)
  const change = data.capitalChange.find(c => c.month === month)
  return (
    <p className="close-done__figure">
      <strong className="hl__value">{fmt(capital.netWorth)}</strong>
      <span>{change && isMonthChange(change) ? t('data.close.resultNetWorthChange', { change: signed(change.end - change.start, fmt) }) : t('data.close.resultNetWorth')}</span>
    </p>
  )
}

/** The last closed month when it does not add up, as Overview's "Unexplained" says it */
function lastMonthGap(s: FinanceSnapshot) {
  const change = s.capitalChange.at(-1), flow = s.cashflow.closedMonth
  if (!change || !isMonthChange(change) || flow?.month !== change.month) return null
  const gap = gapOf(change)
  return { month: change.month, gap, currency: s.baseCurrency, material: isMaterialGap(gap, flow.income + flow.expense) }
}

/** The month-close wizard: one finished month at a time, strictly in order. */
export function MonthCloseView() {
  const { t } = useTranslation()
  const several = useSeveralCurrencies()
  const problemsId = useId()
  const loansId = useId()
  const checkId = useId()
  const accountsId = useId()
  const toast = useToast()
  const confirm = useConfirm()
  const m = useMonthClose()
  const canEdit = useCan('edit')
  const { hidden } = usePrivacy()
  const [adding, setAdding] = useState(false)
  const [accountDirty, setAccountDirty] = useState(false)
  const holdAccountInput = m.holdInput
  const onAccountDirty = useCallback((dirty: boolean) => {
    setAccountDirty(dirty)
    holdAccountInput('new-account', dirty)
  }, [holdAccountInput])
  const onAllocationPending = useCallback((pending: boolean) => {
    holdAccountInput('allocation-lines', pending)
  }, [holdAccountInput])
  const panelsId = useId()
  // the breakdown by category (the Cash flow module's lines): the draft is saved first, the lines are capped by it
  const alloc = useAllocations({
    month: m.state?.month ?? null,
    enabled: m.loaded && !!m.state?.flows && canEdit,
    beforeSave: m.saveIfDirty,
    onPendingChange: onAllocationPending,
  })
  const [reloadVersion, setReloadVersion] = useState(0)
  const terminalBusy = alloc.transitioning || m.closing || m.reopening
  const announcement = useMonthCloseAnnouncement({
    scope: m.state?.month ? `${m.state.month}:${reloadVersion}` : null,
    dirty: accountDirty || m.dirty || alloc.pending,
    busy: m.saving || alloc.saving,
    blocked: !m.loaded || !m.state || (m.flows && canEdit && !alloc.loaded) || !!m.saveError || !!alloc.failure || m.conflict || m.reloading || terminalBusy || m.unreadable.length > 0 || alloc.invalid.length > 0,
    completed: `${m.savedSequence}:${alloc.savedSequence}`,
    edited: `${m.editSequence}:${alloc.editSequence}`,
  })
  const { confirmDiscard } = useUnsavedChanges(terminalBusy || accountDirty || m.dirty || m.saving || m.unreadable.length > 0 || alloc.pending || alloc.invalid.length > 0)
  /** The account whose breakdown is open: one at a time */
  const [open, setOpen] = useState<AccountKey | null>(null)
  const [flowPanel, setFlowPanel] = useState<string | null>(null)
  /** Counts the jumps, so one to a panel already open moves the cursor too */
  const [flowJump, setFlowJump] = useState(0)
  /** The account a bank statement is being loaded for */
  const [statement, setStatement] = useState<AccountKey | null>(null)
  const flowEditor = useRef<HTMLTableRowElement>(null)
  useEffect(() => {
    if (flowPanel) flowEditor.current?.querySelector<HTMLInputElement>('input')?.focus()
  }, [flowPanel, flowJump])
  const excess = m.state?.flows ? alloc.excessOf(m.rows) : []
  // an account whose lines came to exceed a total opens its panel, where the fix is
  const offending = [...new Set(excess.map(e => accountKey(e.name, e.member)))]
  const [seenOffending, setSeenOffending] = useState<AccountKey[]>([])
  if (offending.join('\n') !== seenOffending.join('\n')) {
    setSeenOffending(offending)
    const fresh = offending.find(k => !seenOffending.includes(k))
    if (fresh && (open === null || !offending.includes(open))) setOpen(fresh)
  }
  const problems = m.problemsWith(excess)
  const obstaclesTitleId = useId()
  const doneId = useId()
  // the family in its own order (the snapshot's, as Overview tints it); the wizard's list is sorted by name
  const familyOrder = useSnapshot(s => s.members).data
  const lastGap = useSnapshot(lastMonthGap).data
  const loanRecords = useSnapshot(s => s.capital?.loans).data
  const narrow = useMedia(BESIDE)
  const modules = useClientModules()
  const statementsPath = modules.find(mod => mod.statementsPath)?.statementsPath
  const phone = useMedia(PHONE)
  // after a pause of two or more open months: one grid of month-end balances for all but the newest
  const [catchingUp, setCatchingUp] = useState(false)
  const catchUp = useCatchUp(catchingUp)
  const [typedCells, setTypedCells] = useState<Record<string, string>>({})

  usePageTitle(m.loaded && m.state?.month ? t('data.close.enterTitle', { month: fmtMonthName(m.state.month) }) : null)

  // ?fix=1 is the unexplained row of Overview: it asks at once whether to open the last closed month
  const askToFix = useEffectEvent(() => {
    if (new URLSearchParams(window.location.search).get('fix') !== '1') return
    setQueryParams({ fix: null })
    if (canEdit && m.state?.lastClosed?.reopenable) void reopen(m.state.lastClosed.month)
  })
  useEffect(() => { if (m.loaded) askToFix() }, [m.loaded])

  // what could not be saved without a connection is saved when it is back
  const saveAgain = useEffectEvent(() => {
    if (m.conflict || m.closing || m.reopening) return
    if (m.saveError && m.dirty) void m.save()
    if (alloc.pending) void alloc.flush()
  })
  useEffect(() => {
    const again = () => saveAgain()
    window.addEventListener('online', again)
    return () => window.removeEventListener('online', again)
  }, [])

  if (!m.loaded || !m.state) return <LoadingScreen action={t('routes.close')} />
  const { state, rows } = m
  if (catchingUp && catchUp.state !== null) {
    if (catchUp.failed) {
      return <div className="admin-panel">
        <PageError onRetry={() => void catchUp.refetch()} retrying={catchUp.fetching} />
        <button type="button" className="btn btn--ghost" onClick={() => setCatchingUp(false)}><IconArrowLeft size={16} stroke={2} aria-hidden="true" />{t('routes.close')}</button>
      </div>
    }
    if (catchUp.state === undefined || catchUp.fetching) return <LoadingScreen action={t('routes.close')} />
    return <CatchUpGrid key={catchUp.state.revision} state={catchUp.state} typed={typedCells} onType={(cell, text) => setTypedCells(c => ({ ...c, [cell]: text }))}
      closing={catchUp.closing} onBack={() => setCatchingUp(false)}
      onClose={cells => {
        catchUp.close(cells).then(next => { m.adopt(next); setTypedCells({}); setCatchingUp(false) }, (e: unknown) => {
          // the months changed since the table was read: it is read again, and what was typed stays with its account and month
          if (e instanceof ApiError && e.code === 'draft_conflict') { toast.error(t('data.close.catchUp.changed')); void catchUp.refetch() }
          else toast.error(t('data.close.closeFailed'), e)
        })
      }} />
  }
  const loans = m.loanPayments
  const unreadableLoan = (name: string) => m.unreadable.includes(loanFieldId(name))
  // without the cash-flow module the wizard asks for the balance only
  const columns = closeColumns(m.flows)
  const month = state.month
  const repeated = (name: string) => rows.filter(r => r.name === name).length > 1
  const label = (r: DraftRow) => rowLabel(r, rows)
  const filledOf = (r: DraftRow) => rowFilled(r, columns)
  const named = (name: string, member: string) => (repeated(name) && member ? `${name} (${ownerName(member)})` : name)
  // What blocks closing: unreadable fields (only the screen knows them) and the completeness rules
  const notFilled = rows.filter(r => !filledOf(r)).length
  /** The fields a row still lacks */
  const missingOf = (key: string) => problems.find(p => p.key === key && p.problem.code === 'missing')?.problem.fields ?? []
  // "not filled" of a field is only for a partly filled row (some fields have a value, some do not); an untouched row is counted in the progress card only
  const partlyMissingOf = (key: string) => {
    const missing = missingOf(key)
    return missing.length < columns.length ? missing : []
  }
  /** A row with a value the close refuses: not a number, negative, or lines over their total */
  const brokenKey = (key: AccountKey) => m.unreadable.some(id => id.startsWith(`${key}|`)) || problems.some(p => p.key === key && p.problem.code !== 'missing')
    || alloc.invalid.some(a => accountKey(a.name, a.member) === key)
  const doneOf = (r: DraftRow) => filledOf(r) && !brokenKey(accountKey(r.name, r.member))
  const flowScope = (key: AccountKey) => JSON.stringify([month, reloadVersion, key])
  /** To what the account still needs: its balance, or its income and expenses once the balance is in */
  const jumpToAccount = (key: AccountKey) => {
    const row = rows.find(r => accountKey(r.name, r.member) === key)
    const balanceDone = row?.balance != null && !['balance', 'deposited'].some(x => m.unreadable.includes(`${key}|${x}`))
    if (!m.flows || !balanceDone) return jumpTo(rowInputId(key))
    setFlowPanel(flowScope(key))
    setFlowJump(n => n + 1)
  }
  /** An account's (or a loan's) name in an obstacle line: a link to its first field */
  const link = (name: string, target: string, jump = () => jumpTo(target)) => (
    <a href={`#${target}`} className="link-quiet" onClick={e => { e.preventDefault(); jump() }}>{name}</a>
  )
  const accountLink = (name: string, member: string) => {
    const key = accountKey(name, member)
    return link(named(name, member), rowInputId(key), () => jumpToAccount(key))
  }
  const obstacles: Obstacle[] = [
    ...rows.flatMap(r => columns
      .filter(([field]) => m.unreadable.includes(`${accountKey(r.name, r.member)}|${field}`))
      .map(([field]) => ({
        id: `${accountKey(r.name, r.member)}|${field}`,
        line: <Trans i18nKey="data.close.notNumber" values={{ field: t(`monthClose.field.${field}`) }} components={{ account: accountLink(r.name, r.member) }} />,
      }))),
    ...rows.filter(r => m.unreadable.includes(`${accountKey(r.name, r.member)}|deposited`)).map(r => ({
      id: `${accountKey(r.name, r.member)}|deposited`,
      line: <Trans i18nKey="data.close.notNumber" values={{ field: t('data.close.deposited') }} components={{ account: accountLink(r.name, r.member) }} />,
    })),
    ...loans.filter(l => unreadableLoan(l.name)).map(l => ({
      id: loanFieldId(l.name),
      line: <Trans i18nKey="data.close.notNumber" values={{ field: t('monthClose.loans.amount') }} components={{ account: link(l.name, loanInputId(l.name)) }} />,
    })),
    ...alloc.invalid.map(a => ({
      id: `${accountKey(a.name, a.member)}|lines`,
      line: <Trans i18nKey="data.close.breakDownNotNumber" components={{ account: accountLink(a.name, a.member) }} />,
    })),
    // what is still empty is no obstacle yet: the row says it, and the summary names the account
    ...problems.filter(p => p.problem.code !== 'missing' && !(p.problem.code === 'loan_payment' && unreadableLoan(p.problem.name ?? ''))).map(p => {
      // privacy hides the amounts a problem names (lines over a total), as everywhere else on the screen
      const text = problemText(t, p.problem, hidden ? PRIVACY_MASK : undefined)
      return {
        id: `${p.key}|${text}`,
        line: p.name
          ? <Trans i18nKey="data.close.obstacleLine" values={{ text }} components={{ account: accountLink(p.name, p.member) }} />
          : capitalize(text),
      }
    }),
  ]

  async function close() {
    if (accountDirty && !(await confirmDiscard())) return
    const back = holdFocus()
    const closed = await m.close(alloc.flush)
    if (closed) { setAdding(false); back(doneId) }
  }

  async function reopen(target: string) {
    const title = fmtMonth(target)
    if (!(await confirm({
      title: t('data.close.reopenTitle', { month: title }),
      text: t(accountDirty || m.dirty || m.unreadable.length > 0 || alloc.pending || alloc.invalid.length > 0 ? 'common.unsaved.text' : 'data.close.reopenText'),
      confirmLabel: t('data.close.reopenConfirm'), tone: 'warning',
    }))) return
    if (await alloc.discardAfterTransition(async () => (await m.reopen(target)) ?? false)) {
      setAdding(false)
      setOpen(null)
      toast.success(t('data.close.reopenedToast', { month: capitalize(title) }))
    }
  }

  function addAccount(values: AccountFormValues): string | null {
    const added = draftAccountOrError(values, m.rows)
    if ('error' in added) return added.error
    // draftAccountOrError has already refused a duplicate; m.add keeps its own guard for its other caller (a suggested account)
    m.add(added.row)
    setAdding(false)
    return null
  }

  // The draft saves when focus leaves a field: start on the phone, finish on the computer.
  function onBlur(e: FocusEvent<HTMLFieldSetElement>) {
    if (!terminalBusy && canEdit && m.dirty && !m.saving && e.target instanceof HTMLInputElement) void m.save()
  }

  const blocked = obstacles.length > 0 || notFilled > 0 || m.conflict || m.reloading || alloc.transitioning
  const whyId = `${problemsId}-why`
  const showObstacles = canEdit && rows.length > 0 && obstacles.length > 0
  const reopenable = canEdit && state.lastClosed?.reopenable ? state.lastClosed.month : null
  const reopenDisabled = alloc.transitioning || m.reopening || m.closing || m.conflict || m.reloading
  // every month closed: the last one's gap is the figure Overview leads here with
  const closedCheck = m.closedResult ? m.closedResult.check : !month && lastGap && lastGap.month === state.lastClosed?.month ? lastGap : null
  const gap = closedCheck?.material ? (hidden ? PRIVACY_MASK : fmtCurrency(Math.abs(closedCheck.gap), closedCheck.currency)) : null
  /** The month just closed, or the last one when nothing is left to close, when it does not add up and can be reopened: Fix stands in place of the reopen button */
  const fixable = gap && (!m.closedResult || reopenable === m.closedResult.month) ? reopenable : null
  const reopenButton = reopenable && !fixable && (
    <button className="btn btn--quiet" disabled={reopenDisabled} onClick={() => reopen(reopenable)}>
      {t('data.close.reopen', { month: fmtMonthName(reopenable) })}
    </button>
  )

  /** An account's row of its member's table, and its breakdown panel when open */
  const accountRow = (r: DraftRow, index: number) => {
    const key = accountKey(r.name, r.member)
    const hint = state.hints[key]
    const flowHint = m.flows ? state.flowHints[key] : undefined
    // the steady figures of the fields still empty: the row menu fills them all at once
    const steady = (['active', 'passive', 'expense'] as const).flatMap(f => (flowHint?.[f]?.steady && r[f] === null ? [[f, flowHint[f].last] as const] : []))
    const previous = hint !== undefined && state.lastClosed ? { value: hint, month: state.lastClosed.month } : undefined
    const lastFigure = previous && (hidden ? PRIVACY_MASK : fmtCurrency(previous.value, r.currency))
    const kind = classLabel(r.class)
    const panelId = `${panelsId}-${index}`
    const breakable = m.flows && canEdit && alloc.loaded && (hasFlow(r) || alloc.hasLines(r.name, r.member))
    const expanded = breakable && open === key
    const missing = canEdit ? partlyMissingOf(key) : []
    const toggleBreakdown = () => setOpen(expanded ? null : key)
    const flowId = panelId + '-flows'
    const scope = flowScope(key)
    const showFlows = flowPanel === scope
    const flowFields = ['active', 'passive', 'expense'] as const
    const { active, passive, expense } = r
    // one typed flow is enough for a summary: the empty ones close as zero (missingFields)
    const allFlows = flowFields.some(f => r[f] !== null) && flowFields.every(f => (r[f] ?? 0) >= 0) &&
      !flowFields.some(f => m.unreadable.includes(key + '|' + f))
    const hasAllocations = alloc.hasLines(r.name, r.member)
    const actionsAvailable = !m.conflict && !m.reloading
    const canCopy = m.canMarkUnchanged(r) && (!m.flows || (alloc.loaded && !alloc.failure && !hasAllocations))
    const canUndo = m.canUndoUnchanged(r) && (!m.flows || (alloc.loaded && !hasAllocations))
    const balanceTitle = month ? t('data.close.balanceAt', { date: fmtDay(monthEnd(month)) }) : t('data.field.balance')
    const flowText = (value: number, expense: boolean) => hidden ? PRIVACY_MASK : (value > 0 ? expense ? '−' : '+' : '') + fmtCurrency(value, r.currency)
    const summary = allFlows ? <><span className="close-ops__summary">
      <span>{t('charts.income')} <b>{flowText((active ?? 0) + (passive ?? 0), false)}</b></span>
      <span>{t('charts.expenses')} <b>{flowText(expense ?? 0, true)}</b></span>
    </span> <span className="sr-only">{t('data.close.operations')}: {label(r)}</span></> : <span>{t('data.close.operations')}<span className="sr-only">: {label(r)}</span></span>
    const deposits = canEdit && tracksTransfers(r.class)
    const brokerHelp = (deposits || (m.flows && r.class === 'broker')) && (
      <Disclosure variant="inline" className="close-table__help" title={t('ux.details')}>
        {m.flows && r.class === 'broker' && <span className="close-table__meta">{t('data.close.brokerHint')}</span>}
        {deposits && <span className="close-table__meta">{t('data.close.depositedHint')}</span>}
      </Disclosure>
    )
    const toggleFlows = () => setFlowPanel(showFlows ? null : scope)
    const foldFlows = () => {
      setFlowPanel(null)
      document.querySelector<HTMLButtonElement>(`[aria-controls="${CSS.escape(flowId)}"]`)?.focus()
    }
    return (
      <Fragment key={JSON.stringify([month, key])}>
      <tr className="close-table__row">
        <td>
          <DoneMark done={doneOf(r)} label={t('data.close.rowFilled')} />
          <span className="close-table__account">{r.name}</span>
          <span className="close-table__meta">
            <MetaList items={[
              previous ? fmtDay(monthEnd(previous.month)) + ': ' + lastFigure : several && r.currency, !previous && kind,
              r.closing && t('data.close.closingNow'), r.added && t('data.close.newAccount'),
            ]} />
          </span>
          {!deposits && brokerHelp}
        </td>
        <td className="td-num close-table__balance" data-label={balanceTitle}
          onKeyDown={e => {
            if (e.key !== 'Enter' || e.target !== document.getElementById(rowInputId(key)) || r.balance === null || m.unreadable.includes(key + '|balance')) return
            const balances = Array.from(e.currentTarget.closest('fieldset')?.querySelectorAll<HTMLInputElement>('.close-table__balance input[id]') ?? [])
            e.preventDefault()
            const next = balances.slice(balances.indexOf(e.target as HTMLInputElement) + 1).find(input => input.value === '')
            if (next) next.focus()
            else if (m.flows && !allFlows) setFlowPanel(scope)
          }}>
          {canEdit ? <Amount id={rowInputId(key)} label={t('data.field.balance') + ': ' + label(r)} value={r.balance}
            wrong={false} signed currency={r.currency} problemsId={problemsId} previous={previous}
            missing={missing.includes('balance')} onChange={(v, invalid) => m.edit(key, 'balance', v, invalid)} />
            : r.balance === null ? '—' : hidden ? PRIVACY_MASK : fmtCurrency(r.balance, r.currency)}
          {canEdit && (canCopy || canUndo) && <button type="button" className="link-button close-table__unchanged" disabled={!actionsAvailable}
            aria-label={t(canUndo ? 'data.close.undoUnchanged' : 'data.close.unchanged') + ': ' + label(r)}
            onClick={() => canUndo ? m.undoUnchanged(key) : m.markUnchanged(key)}>
            {t(canUndo ? 'data.close.undoUnchanged' : 'data.close.unchanged')}
          </button>}
        </td>
        {m.flows && <td className="close-ops" data-label={t('data.close.operations')}>
          <button type="button" className="btn btn--quiet close-ops__toggle" aria-expanded={showFlows} aria-controls={flowId} onClick={toggleFlows}>
            {summary}<DisclosureChevron />
          </button>
          {!showFlows && flowFields.some(x => missing.includes(x)) && <span className="sr-only">{t('data.close.fieldMissing')}</span>}
          {canEdit && m.canFillEmptyFlows(r) && <button type="button" className="btn btn--ghost close-ops__none" disabled={!actionsAvailable}
            aria-label={`${t('data.close.none')}: ${t('data.close.operations')}, ${label(r)}`} onClick={() => { m.fillEmptyFlows(key); foldFlows() }}>{t('data.close.none')}</button>}
        </td>}
        <td className="td-actions">
          {canEdit && <div className="close-table__actions">
            <RowMenu label={label(r)} items={[
              ...(breakable ? [{ label: t(expanded ? 'data.close.hideBreakDown' : 'data.close.breakDown'), onSelect: () => { if (!terminalBusy) toggleBreakdown() } }] : []),
              ...(steady.length ? [{ label: t('data.close.fillSteady', { count: steady.length }), onSelect: () => { if (!terminalBusy) for (const [f, v] of steady) m.edit(key, f, v, false) } }] : []),
              r.closing
                ? { label: t('data.close.keepAccount'), onSelect: () => { if (!terminalBusy) m.setClosing(key, false) } }
                : { label: t('data.close.accountClosing'), onSelect: () => { if (!terminalBusy) m.setClosing(key, true) } },
              // a removed new account takes its lines by category with it: left stored, they would close the month as orphans
              ...(r.added ? [{ label: t('data.close.remove'), onSelect: () => {
                if (terminalBusy) return
                if (alloc.hasLines(r.name, r.member)) { alloc.edit(r.name, r.member, [], false, []); void alloc.commit(r.name, r.member) }
                m.remove(key)
              }, danger: true }] : []),
            ]} />
          </div>}
        </td>
      </tr>
      {deposits && <tr className="close-table__deposit">
        <td><span className="close-table__meta">{t('data.close.depositedLabel')}</span>{brokerHelp}</td>
        <td className="td-num">
          <Amount label={t('data.close.deposited') + ': ' + label(r)} value={r.deposited ?? null} signed currency={r.currency} problemsId={problemsId}
            wrong={false} onChange={(v, invalid) => m.edit(key, 'deposited', v, invalid)} />
        </td>
      </tr>}
      {m.flows && <tr hidden={!showFlows} className="close-ops__panel" id={flowId} ref={showFlows ? flowEditor : undefined}><td colSpan={4}>
        <div className="close-ops__fields">{flowFields.map(field => {
          const title = t('data.field.' + field)
          const suggestion = flowHint?.[field]
          return <div key={field} className="close-ops__field">
            <Disclosure variant="inline" title={title}>
              {t('data.close.' + field + 'Help')}
            </Disclosure>
            {canEdit ? <Amount label={title + ': ' + label(r)} value={r[field]} wrong={(r[field] ?? 0) < 0} signed={false}
              currency={r.currency} problemsId={problemsId} missing={missing.includes(field)}
              suggestion={suggestion && state.lastClosed ? { ...suggestion, value: suggestion.last, month: state.lastClosed.month } : undefined}
              onChange={(v, invalid) => m.edit(key, field, v, invalid)} />
              : r[field] === null ? '—' : hidden ? PRIVACY_MASK : fmtCurrency(r[field], r.currency)}
          </div>
        })}</div>
        {canEdit && <p className="note note--help">{t('data.close.transfersNote')}</p>}
        <div className="close-ops__tools">
          {canEdit && alloc.loaded && <button type="button" className="btn btn--ghost" disabled={!actionsAvailable}
            onClick={() => setStatement(key)}>{t('data.statement.open')}</button>}
          {breakable && <button type="button" className="btn btn--quiet" aria-expanded={expanded} aria-controls={expanded ? panelId : undefined}
            aria-label={t('data.close.breakDownFor', { account: label(r) })} onClick={toggleBreakdown}>{t('data.close.breakDown')}</button>}
          <button type="button" className="btn btn--quiet" onClick={foldFlows}>{t('data.close.foldOperations')}</button>
        </div>
      </td></tr>}
      {expanded && (
        <tr className="close-table__panel">
          <td colSpan={m.flows ? 4 : 3}>
            <AllocationEditor
              key={alloc.panelKey(r.name, r.member)} id={panelId} account={label(r)} categories={alloc.categories} mode="autosave"
              totals={{ active: r.active, passive: r.passive, expense: r.expense }}
              items={alloc.linesOf(r.name, r.member)} previous={month ? { month: shiftMonth(month, -1), lines: alloc.lastOf(r.name, r.member, r.currency) } : undefined} typed={alloc.typedOf(r.name, r.member)} allocated={alloc.allocatedOf(r.name, r.member)}
              onChange={(items, invalid, typed, base) => alloc.edit(r.name, r.member, items, invalid, typed, base)}
              onCommit={() => void alloc.commit(r.name, r.member)}
              status={alloc.savingOf(r.name, r.member) ? 'saving' : null} error={alloc.errorOf(r.name, r.member)}
            />
          </td>
        </tr>
      )}
      </Fragment>
    )
  }

  const statementRow = month && rows.find(r => accountKey(r.name, r.member) === statement)
  const statementDialog = statementRow && (
    <StatementDialog key={statement} account={label(statementRow)} currency={statementRow.currency} month={month} categories={alloc.categories}
      loanPayments={loans.filter(l => l.currency === statementRow.currency).map(l => l.amount ?? l.scheduled)}
      replaces={hasFlow(statementRow) || alloc.hasLines(statementRow.name, statementRow.member)}
      onCancel={() => setStatement(null)}
      onApply={({ active, passive, expense, items }) => {
        const { name, member } = statementRow
        const key = accountKey(name, member)
        // the open breakdown would keep the lines it was opened with
        setOpen(null)
        m.edit(key, 'active', active)
        m.edit(key, 'passive', passive)
        m.edit(key, 'expense', expense)
        if (items.length > 0 || alloc.hasLines(name, member)) {
          alloc.edit(name, member, items, false, items.map(i => ({ categoryId: i.categoryId, amount: amountText(i.amount) })))
          void alloc.commit(name, member)
        }
        setStatement(null)
      }} />
  )

  // one table per member, in the rows' order; the tint is the member's place in the family, as on Overview
  const owners = [...new Set(rows.map(r => r.member))]
  const order = familyOrder ?? state.members

  const failed = !!m.saveError || !!alloc.failure
  const mismatch = notFilled === 0 && state.check?.material ? state.check : null
  const status = <>
    {/* the check card is below the accounts, out of sight of the button */}
    {mismatch && !failed && <p className="close-status"><button type="button" className="link-button close-status__check" onClick={() => document.getElementById(checkId)?.scrollIntoView({ block: 'center' })}>
      {t('data.close.check.gap')} {hidden ? PRIVACY_MASK : fmtCurrency(Math.abs(mismatch.gap), mismatch.currency)}
    </button></p>}
    {canEdit && (
      <p className={failed ? 'close-status' : 'close-status close-status--quiet'}>
        {/* "Saved" only once both the draft and the breakdown's lines are through */}
        {m.saveError
          ? <span className="close-status__error" role="alert">{t('data.close.notSaved', { error: m.saveError })}</span>
          : alloc.failure ? <span className="close-status__error">{t('data.close.breakDownFailed', { error: alloc.failure })}</span>
          : m.saving || alloc.saving ? t('data.close.saving')
          : accountDirty || m.dirty || alloc.pending || m.unreadable.length > 0 ? t('data.close.unsaved')
          : state.draftSavedAt ? t('data.close.savedAtAuto', { time: new Date(state.draftSavedAt).toLocaleTimeString(currentLanguage(), { hour: '2-digit', minute: '2-digit' }) })
          : t('data.close.autosave')}
      </p>
    )}
    {/* why the close is off: the accounts left are named beside it, so that reason is only read out; a failed save is the reason itself */}
    {canEdit && blocked && month && <p id={whyId} className={notFilled > 0 || failed ? 'sr-only' : 'close-status close-status--why'}>
      {t(notFilled > 0 ? 'data.close.cannotClose' : 'data.close.cannotCloseInvalid', { month: fmtMonth(month) })}
    </p>}
  </>
  const actions = canEdit && month && <>
    {/* only after a failed save: everything else saves on its own; on a phone a text button, so the bar keeps one filled one */}
    {(m.saveError || (alloc.failure && alloc.pending)) && !m.conflict && (
      <button className={phone ? 'btn btn--quiet close-action__retry' : 'btn btn--ghost close-action__retry'} disabled={m.saving || alloc.saving || m.reloading} onClick={() => void (m.saveError ? m.save() : alloc.flush())}>
        {t('data.close.retry')}
      </button>
    )}
    {(m.saveError || alloc.pending || alloc.failure) && (
      <button className="btn btn--quiet close-action__reload" disabled={m.saving || m.closing || m.reloading} onClick={async () => {
        if (await m.reloadDiscardingEdits(alloc.prepareReload)) { setReloadVersion(v => v + 1); setOpen(null) }
      }}>{t('data.close.reloadDraft')}</button>
    )}
    {/* blocked, the close stays focusable (aria-disabled) so its reason is read out; a press does nothing */}
    <button className="btn btn--primary close-action__close" disabled={m.closing || m.reopening} aria-disabled={blocked || undefined}
      aria-describedby={blocked ? [whyId, showObstacles ? problemsId : ''].filter(Boolean).join(' ') : undefined}
      onClick={() => { if (!blocked) void close() }}>
      <span className="btn__well"><IconCheck size={16} stroke={2} aria-hidden="true" /></span>
      {t('data.close.closeMonth', { month: phone ? fmtMonthName(month) : fmtMonth(month) })}
    </button>
  </>
  const summary = {
    filled: rows.filter(doneOf).length, total: rows.length,
    left: rows.filter(r => !doneOf(r)).map(r => ({ key: accountKey(r.name, r.member), label: label(r) })),
    onJump: canEdit ? jumpToAccount : undefined,
    totals: state.totals, since: state.lastClosed && t(`dates.monthTo.${Number(state.lastClosed.month.slice(5, 7))}`),
    status, actions,
  }

  // the loans' own card: a total only where it adds something, their share of the income once the month is complete
  const paid = new Map<string, number>()
  for (const l of loans) paid.set(l.currency, (paid.get(l.currency) ?? 0) + (l.amount ?? 0))
  const share = state.check && paid.size === 1 && notFilled === 0 && state.check.income > 0 ? state.check.loans / state.check.income * 100 : null

  return (
    <>
    <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">{announcement}{announcement === t('data.close.savedAnnouncement') && mismatch && `. ${t('data.close.check.gap')} ${hidden ? PRIVACY_MASK : fmtCurrency(Math.abs(mismatch.gap), mismatch.currency)}`}</span>
    {statementDialog}
    <fieldset key={reloadVersion} className="close-view" disabled={terminalBusy} onBlur={onBlur}>
      <ViewOnlyNote right="edit" />
      {/* the month just closed, or nothing left to close: one card with its net worth, what comes next and the undo */}
      {(m.closedResult || (!month && state.nextOpensOn)) && (
        <section className="card card--p close-done" aria-labelledby={doneId}>
          <h2 id={doneId} tabIndex={-1} className="close-done__title">
            {m.closedResult ? t('data.close.closedToast', { month: capitalize(fmtMonth(m.closedResult.month)) }) : t('data.close.allClosed')}
          </h2>
          {m.closedResult && <ClosedNetWorth month={m.closedResult.month} />}
          {gap && <p className="close-done__gap">{fixable
            ? <Trans i18nKey={m.closedResult ? 'data.close.resultGap' : 'data.close.lastGap'} values={{ amount: gap, month: capitalize(fmtMonthName(fixable)) }} components={{ fix: <button type="button" className="link-button" disabled={reopenDisabled} onClick={() => reopen(fixable)} /> }} />
            : <>{t('data.close.check.gap')} {gap}</>}</p>}
          {!m.closedResult && !month && state.nextOpensOn && <p className="note note--help">
            {t('data.close.nextOne', { month: capitalize(fmtMonth(shiftMonth(monthOf(state.nextOpensOn), -1))), day: fmtDay(state.nextOpensOn) })}
          </p>}
          {(m.closedResult || (!month && reopenButton)) && <div className="close-done__actions">
            {m.closedResult && <Link to={`/?month=${m.closedResult.month}`} className="btn btn--primary">{t('data.close.viewResults')}</Link>}
            {/* what the finished month still leaves to do comes first: the undo alone would read as advice to press it */}
            {modules.map(({ key, ClosedMonthTodo }) => ClosedMonthTodo && <ClosedMonthTodo key={key} justClosed={m.closedResult?.month} />)}
            {!month && reopenButton}
          </div>}
        </section>
      )}

      {/* not while the wizard holds input it has not saved: closing its month in the grid would drop it */}
      {canEdit && state.catchUp && !m.closedResult && !m.dirty && (
        <div className="notice catch-up__offer">
          <span className="notice__text">{t('data.close.catchUp.offer', { count: state.queue.length })}</span>
          <button type="button" className="btn btn--quiet" onClick={() => { catchUp.reset(); setCatchingUp(true) }}>{t('data.close.catchUp.offerButton', { count: state.queue.length })}</button>
        </div>
      )}
      {month && (
        <>
          <CloseProgress month={month} empty={rows.length === 0} flows={m.flows} loans={loans.length > 0} first={!state.lastClosed}
            statementsPath={canEdit && !state.lastClosed ? statementsPath : undefined} later={state.queue.slice(1)} />
          {reopenButton && <PageAction>{reopenButton}</PageAction>}
          {state.strayRows > 0 && (
            <p className="note note--help mb-2">
              {t('data.close.stray', { count: state.strayRows })}
            </p>
          )}

          {rows.length === 0 ? (!adding && (
            <div className="empty">
              {state.lastClosed && <p className="mb-2">{t('data.close.addFirst', { month: fmtMonth(month) })}</p>}
              {/* nothing to close yet, so adding the accounts is the screen's one main action */}
              {canEdit && <button className="btn btn--primary" onClick={() => setAdding(true)}>{t('data.accounts.addInClose')}</button>}
            </div>
          )) : (
            <section className="card card--p" aria-labelledby={accountsId}>
              <h2 id={accountsId} className="panel-title">{t('data.close.accountsOn', { date: fmtDay(monthEnd(month)) })}</h2>
              <div className={narrow ? undefined : 'side-split'}>
                <div className="side-split__main">
                  {owners.map(member => (
                    <CloseOwnerGroup key={member} member={member} members={order} flows={m.flows}>
                      {rows.map((r, index) => r.member === member && accountRow(r, index))}
                    </CloseOwnerGroup>
                  ))}
                  {canEdit && !adding && <button className="btn btn--primary close-add" onClick={() => setAdding(true)}>{t('data.accounts.add')}</button>}
                </div>
                {!narrow && <CloseSide {...summary} />}
              </div>
            </section>
          )}

          {canEdit && adding && (
            <AccountForm
              members={state.members} currencies={state.currencies}
              suggestions={[...new Set([...rows.map(r => r.name), ...state.suggested.map(a => a.name)])]}
              onAdd={addAccount} onCancel={() => setAdding(false)}
              onDirtyChange={onAccountDirty} beforeCancel={accountDirty ? confirmDiscard : undefined}
              busy={alloc.transitioning || m.closing || m.reopening}
            />
          )}

          {canEdit && state.suggested.length > 0 && (
            <div className="close-suggest">
              <span>{t('data.close.suggested')}</span>
              {state.suggested.filter(a => !rows.some(r => accountKey(r.name, r.member) === accountKey(a.name, a.member))).map(a => {
                const title = a.member ? `${a.name} (${ownerName(a.member)})` : a.name
                return (
                  <button key={accountKey(a.name, a.member)} type="button" className="btn btn--ghost" aria-label={t('data.close.addSuggested', { name: title })}
                    onClick={() => m.add({ ...a, balance: null, active: null, passive: null, expense: null, closing: false, added: true })}>
                    + {title}
                  </button>
                )
              })}
            </div>
          )}

          {showObstacles && (
            <div id={problemsId} className="alert alert--warning close-problems">
              <h2 id={obstaclesTitleId} className="close-problems__title">{t('data.close.obstacles')}</h2>
              <ul aria-labelledby={obstaclesTitleId}>
                {obstacles.map(o => <li key={o.id}>{o.line}</li>)}
              </ul>
            </div>
          )}

          <div className="close-pair">
            {state.check && <CloseCheck id={checkId} check={state.check} month={month} total={rows.length} />}
            {m.flows && loans.length > 0 && (
              <section className="card card--p" aria-labelledby={loansId}>
                <h2 id={loansId} className="panel-title">{t('monthClose.loans.title')}</h2>
                <p className="note note--help">{t('monthClose.loans.note')}</p>
                <ul className="row-list close-loans">
                  {loans.map(l => {
                    const record = loanRecords?.find(x => x.name === l.name)
                    return <li key={l.name} className="row-list__row">
                      <Avatar icon={rowIcon(record?.type ?? '')} color="debt" size="md" />
                      <div className="row-list__text"><strong>{l.name}</strong>{record?.member && <span className="note">{ownerName(record.member)}</span>}</div>
                      <div className="close-loans__amount">
                        {canEdit ? (
                          <Amount
                            id={loanInputId(l.name)} label={`${t('monthClose.loans.amount')}: ${l.name}`} value={l.amount}
                            wrong={l.amount === null || l.amount < 0} signed={false} currency={l.currency} problemsId={problemsId}
                            scheduled={l.deleted ? undefined : l.scheduled} onChange={(v, invalid) => m.setLoanPayment(l.name, v, invalid)}
                          />
                        ) : l.amount === null ? '—' : hidden ? PRIVACY_MASK : fmtCurrency(l.amount, l.currency)}
                      </div>
                    </li>
                  })}
                </ul>
                {(loans.length > 1 || share !== null) && [...paid].map(([currency, amount]) => (
                  <p key={currency} className="close-loans__total">
                    <span>{share !== null ? t('monthClose.loans.totalShare', { share: fmtPct(share) }) : t('monthClose.loans.total')}</span>
                    <span>{hidden ? PRIVACY_MASK : fmtCurrency(amount, currency)}</span>
                  </p>
                ))}
              </section>
            )}
          </div>
        </>
      )}

      {/* with every month closed there is no header: the undo of the last one stands on its own */}
      {!month && !state.nextOpensOn && !m.closedResult && reopenButton && <div className="close-head">{reopenButton}</div>}

      {state.incomplete.length > 0 && (
        <Disclosure variant="inline" className="close-old" title={t('data.close.old')}>
          <ul>
            {state.incomplete.map(x => (
              <li key={x.month}>
                {t('data.close.oldMissing', { month: fmtMonth(x.month), count: x.missing })}
              </li>
            ))}
          </ul>
          <p>
            <Trans i18nKey="data.close.oldNote" components={{ accounts: <Link to="/accounts" className="link-accent" /> }} />
          </p>
        </Disclosure>
      )}

      {month && narrow && rows.length > 0 && <CloseBar {...summary} />}
    </fieldset>
    </>
  )
}
