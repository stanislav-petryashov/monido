// "Categories by month" on the Categories screen: a month's accounts with what each still leaves without a category, the
// AllocationEditor opened in place under its row, the loan payments (split by themselves) with the cards they were paid
// from, and the free sources ("Other sources") that are not accounts; beside them the month's share split and what is left.
import { holdFocus } from '../../lib/pageFocus'
import { ownerName } from '../../lib/ownerName'
import { focusInvalid } from '../../pages/admin/ui/focusInvalid'
import { useId, useState, type FormEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useUnsavedChanges } from '../../lib/useUnsavedChanges'
import { Trans, useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { accountKey } from '../../domain/accounts'
import { monthTotals } from '../../domain/cashflow'
import { shiftMonth } from '../../domain/dates'
import { unsplitTotals } from '../../domain/unsplitTotals'
import type { SpendingRecords } from '../../domain/api'
import { STATEMENT_SOURCE_PREFIX } from '../../domain/statements'
import { allocationSummary, lastLines, sameItems, type LastLine } from '../../domain/spending'
import type { CategoryDirection, SpendingCategory } from '../../domain/types'
import { apiSend } from '../../lib/api'
import { setQueryParams } from '../../lib/queryAddress'
import { fmtMonth, fmtMonthOf, fmtPct } from '../../lib/formatters'
import { useConfirm } from '../../lib/notifyState'
import { useMoney } from '../../lib/privacy'
import { useSnapshot } from '../../lib/useFinanceData'
import { OwnerAvatar } from '../../components/ui/OwnerAvatar'
import { Link } from '../../components/ui/Link'
import { FactList } from '../../components/cards/FactList'
import { FigureMeter } from '../../components/ui/FigureMeter'
import { SideSplit } from '../../components/ui/SideSplit'
import { useLoadFailedToast, monthCloseQuery } from '../../pages/admin/adminQuery'
import { RowMenu } from '../../pages/admin/ui/RowMenu'
import { MonthOverview } from './MonthOverview'
import type { MonthCoverage } from './monthCoverage'
import { useBreakdownMonth } from './useBreakdownMonth'
import { AllocationEditor, type AllocationItem } from './AllocationEditor'
import { SourceDialog, type Source, type SourceItem } from './SourceDialog'
import { SPENDING_BASE, useSpendingLists, useSpendingWrite } from './spendingWrites'
import { wholeShare } from './wholeShare'

const P = 'modules.cashflow.flows.breakdown'
type Account = SpendingRecords['accounts'][number]
const INCOME: CategoryDirection = 'income'
const EXPENSE: CategoryDirection = 'expense'
/** An account with nothing to split this month: every total zero and no line */
const still = (a: Account) => !a.orphaned && !a.items.length && !!a.totals && Object.values(a.totals).every(v => v === 0)

/** Both directions of an account are split in full: its lines can only be changed */
const allSplit = (a: Account) => a.items.length > 0 && [INCOME, EXPENSE].every(direction => {
  const { over, rest } = allocationSummary(a.allocated, a.totals, direction)
  return !over.length && rest !== null && Math.round(rest) === 0
})

type Summary = ReturnType<typeof allocationSummary>

const accountName = (a: Pick<Account, 'bank' | 'member'>) => (a.member ? `${a.bank} (${ownerName(a.member)})` : a.bank)

export function BreakdownBlock({ data, canEdit }: { data: SpendingRecords; canEdit: boolean }) {
  const { t } = useTranslation()
  const titleId = useId(), monthId = useId()
  const confirm = useConfirm()
  const send = useSpendingWrite()
  const lists = useSpendingLists()
  const wizard = useQuery(monthCloseQuery)
  useLoadFailedToast(wizard)
  // the base-currency view of each closed month (the coverage and what is left), and the loan payments: the snapshot's
  const snapshot = useSnapshot().data
  const money = useMoney()
  /** An amount of the snapshot, in its base currency */
  const fmt = (v: number) => money(v, snapshot?.baseCurrency)
  const [editing, setEditing] = useState<string | null>(null)
  const { coverage, shown } = useBreakdownMonth(data)
  const month = shown?.month ?? ''
  const showMonth = (ym: string) => setQueryParams({ month: ym })
  /** The free source's window: `new` — empty (on the selected month), a source — opened on its month to edit */
  const [sourceDialog, setSourceDialog] = useState<{ edit: Source | null; month?: string } | null>(null)

  const categories = data.categories
  const expenseCategories = categories.filter(c => c.flow === 'expense')
  const loanCategory = categories.find(c => c.kind === 'loan_payment')?.id
  const usable = categories.some(c => c.kind !== 'loan_payment')
  const ready = lists.ready
  const hasLines = data.accounts.some(a => a.items.length > 0) || data.sources.length > 0
  const ofMonth = (source: { month: string; coveragePct: number | null; unallocatedBase: number | null }[] | undefined, ym: string) => source?.find(m => m.month === ym)
  const share = (ym: string) => ({ expense: ofMonth(snapshot?.spending?.months, ym)?.coveragePct ?? null, income: ofMonth(snapshot?.income?.months, ym)?.coveragePct ?? null })

  /** What an account still leaves without a category, a line for each direction that has something to say */
  function state(a: Account): ReactNode {
    if (a.orphaned) return <span className="note note--error">{t(`${P}.orphaned`)}</span>
    const [income, expense] = [INCOME, EXPENSE].map(direction => allocationSummary(a.allocated, a.totals, direction)) as [Summary, Summary]
    const amount = (rest: number) => money(rest, a.currency ?? undefined)
    const open = (s: Summary) => !s.over.length && s.rest !== null && Math.round(s.rest) > 0
    if (open(income) && open(expense)) return <span className="note">{t(`${P}.leftBoth`, { income: amount(income.rest!), expense: amount(expense.rest!) })}</span>
    const lines = ([[income, 'income'], [expense, 'expenses']] as const).flatMap(([s, name]) => {
      if (s.over.length) return [<span key={name} className="note note--error">{`${t(`${P}.${name}`)}: ${t(`${P}.overTotal`)}`}</span>]
      if (s.rest === null) return [<span key={name} className="note">{`${t(`${P}.${name}`)}: ${t(`${P}.unknownTotal`)}`}</span>]
      return open(s) ? [<span key={name} className="note">{t(name === 'income' ? `${P}.leftIncome` : `${P}.leftExpense`, { amount: amount(s.rest) })}</span>] : []
    })
    return lines.length > 0 ? lines : <span className="note">{t(`${P}.split`)}</span>
  }

  const label = (a: Account) => `${accountName(a)}, ${fmtMonth(a.month)}`
  const action = (a: Account) => t(allSplit(a) ? 'data.common.edit' : `${P}.breakDown`)
  const keyOf = (a: Account) => `${a.month}|${accountKey(a.bank, a.member)}`

  /** Open the saved month so its updated rows are visible in the timeline. */
  async function revealing(month: string, saved: Promise<boolean>): Promise<boolean> {
    const done = await saved
    if (done) showMonth(month)
    return done
  }

  /** `base` — the lines the edit started from: the server refuses the save (409 row_changed) when they changed meanwhile */
  async function saveAccount(month: string, a: Pick<Account, 'bank' | 'member'>, items: AllocationItem[], base: AllocationItem[], ok: string): Promise<boolean> {
    return revealing(month, send(() => apiSend(`${SPENDING_BASE}/months/${month}/account`, 'PUT', { bank: a.bank, member: a.member, items, base }),
      [ok, `${accountName(a)}, ${fmtMonth(month)}`], t('data.common.saveFailed')))
  }

  async function clearLines(a: Account, orphan: boolean) {
    const name = label(a)
    const key = orphan ? 'delete' : 'clear'
    if (!(await confirm({ title: t(`${P}.${key}Title`, { name }), text: t(`${P}.${key}Text`), confirmLabel: t(`${P}.${key}`), tone: 'danger' }))) return
    await saveAccount(a.month, a, [], a.items, t(`${P}.${orphan ? 'deleted' : 'cleared'}`))
  }

  async function saveSource(ym: string, source: string, items: SourceItem[], base: SourceItem[]): Promise<boolean> {
    if (!ready) return false
    return revealing(ym, send(() => apiSend(`${SPENDING_BASE}/months/${ym}/${encodeURIComponent(source)}`, 'PUT', { items, base }), [t('modules.cashflow.spending.months.saved'), `${source}, ${fmtMonth(ym)}`], t('data.common.saveFailed')))
  }

  /** `base` — the lines shown: the server refuses the delete (409 row_changed) when they changed meanwhile */
  async function deleteSource(ym: string, source: string, base: SourceItem[]) {
    const name = `${source}, ${fmtMonth(ym)}`
    if (!(await confirm({ title: t('modules.cashflow.spending.months.deleteTitle', { name }), text: t('modules.cashflow.spending.months.deleteText'), confirmLabel: t('data.common.delete'), tone: 'danger' }))) return
    await send(() => apiSend(`${SPENDING_BASE}/months/${ym}/${encodeURIComponent(source)}`, 'DELETE', { base }), [t('modules.cashflow.spending.months.deleted'), name], t('data.common.deleteFailed'))
  }

  const sourceMenu = (s: Source) => canEdit && (
    <RowMenu label={`${s.source}, ${fmtMonth(s.month)}`} items={[
      // a legacy statement source: the server refuses a save under that name, it can only be deleted
      ...(s.source.startsWith(STATEMENT_SOURCE_PREFIX) ? [] : [{ label: t('data.common.edit'), onSelect: () => setSourceDialog({ edit: s }) }]),
      { label: t('data.common.delete'), danger: true, onSelect: () => void deleteSource(s.month, s.source, s.items) },
    ]} />
  )

  function renderMonth(item: MonthCoverage) {
    const month = item.month
    const shown = data.accounts.filter(a => a.month === month && !still(a))
    const loans = (snapshot?.cashflow?.rows ?? []).filter(r => r.loan && r.month === month)
    // null — a payment has no rate
    const loanTotal = monthTotals(loans, month)?.expense ?? null
    // the cards the loans were paid from: their sums are inside the loan payments, not beside them
    const paidLoan = (s: Source) => loans.length > 0 && s.items.length > 0 && s.items.every(i => i.categoryId === loanCategory)
    const sources = data.sources.filter(s => s.month === month)
    const sums = (s: Source) => <p className="row-list__value">{s.totals.map(x => money(x.amount, x.currency)).join(', ')}</p>
    return <>
      {item.status === 'notClosed' && <p className="note month-ledger__notice">{t('data.accounts.notClosed')}{' '}<Link className="link-accent" to="/close">{t(`modules.cashflow.flows.coverage.${(wizard.data?.month ?? wizard.data?.queue?.[0]) === item.month ? 'fill' : 'close'}`)}</Link></p>}
      {(item.status === 'noRecords' || item.status === 'missingTotals') && <p className="note month-ledger__notice">{t('modules.cashflow.flows.coverage.noRecordsNote')}{' '}<Link className="link-accent" to="/accounts">{t('modules.cashflow.flows.coverage.accounts')}</Link></p>}
      {item.selectable && (
        <ul className="row-list cat-rows" aria-label={`${t(`${P}.title`)}: ${fmtMonth(month)}`}>
          {shown.map(a => {
            const open = canEdit && editing === keyOf(a)
            return (
              <li key={`a|${keyOf(a)}`} className={open ? 'row-list__row cat-row--open' : 'row-list__row'}>
                <OwnerAvatar member={a.member} members={snapshot?.members ?? []} />
                <div className="row-list__text"><strong>{a.bank}</strong>{a.member && <span className="sr-only">{ownerName(a.member)}</span>}{state(a)}</div>
                {canEdit && <>
                  {!a.orphaned && !open && <button type="button" className={`btn btn--${allSplit(a) ? 'quiet' : 'ghost'}`} aria-label={`${action(a)}: ${label(a)}`} onClick={() => setEditing(keyOf(a))}>{action(a)}</button>}
                  {(a.orphaned || a.items.length > 0) && <RowMenu label={label(a)} items={a.orphaned
                    ? [{ label: t(`${P}.delete`), danger: true, onSelect: () => void clearLines(a, true) }]
                    : [{ label: t(`${P}.clear`), danger: true, onSelect: () => void clearLines(a, false) }]} />}
                </>}
                {open && <InlineEditor account={a} last={lastLines(data.accounts, a.month, a)} categories={categories} onCancel={() => { const back = holdFocus(); setEditing(null); back() }}
                  onSave={async (items, base) => { const back = holdFocus(); const done = await saveAccount(a.month, a, items, base, t('modules.cashflow.allocation.saved')); if (done) { setEditing(null); back() } return done }} />}
              </li>
            )
          })}
          {sources.filter(s => !paidLoan(s)).map(s => (
            <li key={`s|${s.source}`} className="row-list__row">
              <div className="row-list__text"><strong>{s.source}</strong><span className="note">{t(`${P}.otherSource`)}</span></div>
              {sums(s)}{sourceMenu(s)}
            </li>
          ))}
          {loans.length > 0 && (
            <li className="row-list__row">
              <div className="row-list__text"><strong>{t('modules.cashflow.spending.loanPayments')}</strong><span className="note">{t(`${P}.loansAuto`)}</span></div>
              <p className="row-list__value">{loanTotal === null ? '—' : fmt(loanTotal)}</p>
              {canEdit && sources.some(paidLoan) && <span className="row-menu__trigger" aria-hidden="true" />}
            </li>
          )}
          {sources.filter(paidLoan).map(s => (
            <li key={`l|${s.source}`} className="row-list__row cat-row--sub">
              <div className="row-list__text"><strong>{s.source}</strong></div>
              {sums(s)}{sourceMenu(s)}
            </li>
          ))}
        </ul>
      )}
    </>
  }

  /** The month beside its rows: the share split, what is left, the accounts without movement; null — nothing of it is known */
  function summary(item: MonthCoverage): ReactNode {
    const part = item.status === 'notClosed' ? { expense: null, income: null } : share(item.month)
    const pct = part.expense ?? part.income
    const left = item.status !== 'notClosed' && snapshot && pct !== null ? unsplitTotals(snapshot, item.month) : null
    const facts = left ? ([['leftExpenses', left.expense], ['leftIncomes', left.income]] as const)
      .filter(([, v]) => v === null || Math.round(v) > 0).map(([key, v]) => ({ key, label: t(`${P}.${key}`), value: v === null ? '—' : fmt(v) })) : []
    const quiet = data.accounts.filter(a => a.month === item.month && still(a))
    if (pct === null && quiet.length === 0) return null
    return <>
      {pct !== null && <FigureMeter value={fmtPct(wholeShare(pct), { digits: 0 })} pct={pct} label={t(part.expense !== null ? `${P}.expensesSplit` : `${P}.incomeSplit`, { month: fmtMonthOf(item.month) })} />}
      {facts.length > 0 && <FactList rows={facts} />}
      {quiet.length > 0 && <p className="note">{t(`${P}.idle`, { names: quiet.map(a => a.bank).join(', ') })}</p>}
    </>
  }

  const title = t(`${P}.title`)
  const side = shown ? summary(shown) : null
  const main = (
    <>
      {shown
        ? <>
          <MonthOverview items={coverage} selected={month} onSelect={m => { setEditing(null); showMonth(m) }} share={share} title={title} titleId={titleId} controls={monthId} />
          <div id={monthId}>
            <h3 className="sr-only" aria-live="polite">{fmtMonth(month)}</h3>
            {renderMonth(shown)}
          </div>
        </>
        : <>
          <div className="panel-head"><h2 className="panel-title" id={titleId}>{title}</h2></div>
          <p className="note"><Trans i18nKey={`${P}.noMonths`} components={{ close: <Link to="/close" className="link-accent" /> }} /></p>
        </>}
      {!hasLines && data.accounts.length > 0 && <p className="note">{t(`${P}.empty`)}</p>}
      {canEdit && ready && !usable && <p className="note">{t('modules.cashflow.spending.months.needCategories')}</p>}
      {canEdit && ready && usable && <button type="button" className="link-button cat-rows__add" onClick={() => setSourceDialog({ edit: null, ...(shown ? { month } : {}) })}>{t(`${P}.addSource`)}</button>}

      {canEdit && sourceDialog && (
        <SourceDialog ready={ready} categories={expenseCategories} currencies={lists.currencies} currency={lists.familyCurrency} entries={data.sources}
          edit={sourceDialog.edit} month={sourceDialog.month} onSave={saveSource} onCancel={() => setSourceDialog(null)} />
      )}
    </>
  )
  return <section className="card card--p" aria-labelledby={titleId}><SideSplit label={t('ux.summary')} side={side}>{main}</SideSplit></section>
}

/**
 * The editor in place under its account's row, with an explicit Save: the account's two directions side by side, the
 * remainders updating as one types, the lines replaced as a whole on Save. Enter saves, Escape cancels (asking first
 * when something was typed); a refused save (409 row_changed) keeps it open with what was typed.
 */
function InlineEditor({ account, last, categories, onSave, onCancel }: {
  account: Account
  last: LastLine[]
  categories: SpendingCategory[]
  /** `base` — the lines as they were when the editor opened: lines saved meanwhile elsewhere make the server refuse (409) */
  onSave: (items: AllocationItem[], base: AllocationItem[]) => Promise<boolean>
  onCancel: () => void
}) {
  const { t } = useTranslation()
  // the lines the edit starts from, fixed when the editor opens: a refetch with another device's lines does not move them
  const [base] = useState(account.items)
  const [allocated] = useState(account.allocated)
  const [edit, setEdit] = useState<{ items: AllocationItem[]; invalid: boolean; empty: boolean }>({ items: base, invalid: false, empty: false })
  const [unfilled, setUnfilled] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const { confirmDiscard } = useUnsavedChanges(dirty && !busy)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    if (edit.invalid) { focusInvalid(e.currentTarget); return }
    // only empty lines were added: "saved" would be said of nothing
    if (edit.empty && sameItems(edit.items, base)) { setUnfilled(true); focusInvalid(e.currentTarget); return }
    setBusy(true)
    const done = await onSave(edit.items, base)
    setBusy(false)
    if (done) setDirty(false)
  }
  async function cancel() {
    if (dirty && !(await confirmDiscard())) return
    onCancel()
  }
  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return
    e.preventDefault()
    e.stopPropagation()
    void cancel()
  }
  return (
    <form className="breakdown-editor" onSubmit={e => void submit(e)} onKeyDown={onKeyDown} aria-label={t(`${P}.breakDownTitle`, { name: accountName(account), month: fmtMonth(account.month) })}>
      <AllocationEditor account={accountName(account)} categories={categories} totals={account.totals} items={base} allocated={allocated}
        previous={{ month: shiftMonth(account.month, -1), lines: last }} mode="explicit" unfilled={unfilled}
        onChange={(items, invalid, typed) => { setDirty(true); setUnfilled(false); setEdit({ items, invalid, empty: typed.some(l => !l.amount.trim()) }) }} />
      <div className="breakdown-editor__foot">
        <p className="note">{t(`${P}.editorNote`)}</p>
        <button type="button" className="btn btn--quiet" onClick={() => void cancel()}>{t('common.cancel')}</button>
        <button type="submit" className="btn btn--primary" disabled={busy}>{t('data.common.save')}</button>
      </div>
    </form>
  )
}
