import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import { Loading } from '../../components/ui/Loading'
import type { MonthCloseState, StatementContext } from '../../domain/api'
import type { HistoryProblem } from '../../domain/historyImport'
import type { SpendingCategory } from '../../domain/types'
import { apiFetch, apiSend } from '../../lib/api'
import { useFamilyCurrency } from '../../lib/familySettings'
import { capitalize, fmtMonth } from '../../lib/formatters'
import { readOperations } from '../../lib/statementFile'
import {
  balanceAt, choiceOf, closingFrom, firstWholeMonth, groupEntries, lastWholeMonth, linksOf, monthsBetween, planEntries, spanOf, totalsOf,
  type Choice,
} from '../../lib/statementImport'
import { navigate } from '../../lib/router'
import { useUnsavedChanges } from '../../lib/useUnsavedChanges'
import { spendingQuery } from '../../modules/cashflow/spendingWrites'
import { ADMIN_QUERY, monthCloseQuery, useAdminWrite, useSnapshotWrite } from '../admin/adminQuery'
import { parseAmount } from '../admin/amount'
import { useStatementWords } from '../admin/statementWords'
import { StatementsCategories } from './StatementsCategories'
import { StatementsCheck } from './StatementsCheck'
import { StatementsFiles } from './StatementsFiles'
import { currencyOfFile, type AccountFile, type LoadedFile } from './statementFiles'
import { useRemoveHistory } from './useRemoveHistory'
import './statements.css'

const contextQuery = { queryKey: ['admin', 'month-close', 'statements'], queryFn: () => apiFetch<StatementContext>('/api/month-close/statements'), ...ADMIN_QUERY }
/** The standard categories a bank's own names are listed for (`data.statements.banks.<key>`) */
const BANK_NAMES = ['housing', 'utilities', 'communications', 'groceries', 'transport', 'car', 'health', 'children', 'cafes', 'entertainment', 'shopping', 'clothing', 'home', 'beauty', 'sport', 'education', 'travel', 'other', 'salary', 'cashback', 'interest'] as const
const STEPS = ['files', 'categories', 'check'] as const
type Step = typeof STEPS[number]

/** "Load bank statements" in place of Settings → Data: waits for what the steps work with. */
export function StatementsImport({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const state = useQuery(monthCloseQuery)
  const context = useQuery(contextQuery)
  const spending = useQuery(spendingQuery)
  const [loaded, setLoaded] = useState<number | null>(null)
  if (loaded !== null) return <Loaded count={loaded} imported={state.data?.history.imported ?? null} onClose={onClose} />
  if (state.data && context.data && spending.data) return <Steps state={state.data} context={context.data} categories={spending.data.categories} onClose={onClose} onLoaded={setLoaded} />
  return (
    <div className="general-settings statements">
      {state.isError || context.isError || spending.isError
        ? <><p role="alert">{t('data.common.loadFailed')}</p><div className="form-actions form-actions--start"><button type="button" className="btn btn--ghost" onClick={onClose}>{t('data.statements.back')}</button></div></>
        : <Loading className="reminder-state" />}
    </div>
  )
}

function Loaded({ count, imported, onClose }: { count: number; imported: { first: string; last: string } | null; onClose: () => void }) {
  const { t } = useTranslation()
  const [remove, removing] = useRemoveHistory()
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => title.current?.focus(), [])
  return (
    <div className="general-settings statements">
      <h2 ref={title} tabIndex={-1} className="statements__title">{t('data.statements.loaded', { count })}</h2>
      <p className="note note--help">{t('data.statements.loadedText')}</p>
      <div className="form-actions form-actions--start">
        <button type="button" className="btn btn--primary" disabled={removing} onClick={() => navigate('/')}>{t('data.statements.done')}</button>
        <button type="button" className="btn btn--ghost" disabled={removing || !imported} onClick={() => void remove(imported).then(done => { if (done) onClose() })}>{t('data.history.remove')}</button>
      </div>
    </div>
  )
}

interface StepsProps {
  state: MonthCloseState
  context: StatementContext
  categories: SpendingCategory[]
  onClose: () => void
  onLoaded: (months: number) => void
}

/**
 * Files, categories, check: the past months from the accounts' statements (src/lib/statementImport.ts). The files stay in the
 * browser; the months' totals and the answers about payees are sent by the last button, after a dry run on the server.
 */
function Steps({ state, context, categories, onClose, onLoaded }: StepsProps) {
  const { t } = useTranslation()
  const words = useStatementWords()
  const familyCurrency = useFamilyCurrency()
  const [step, setStep] = useState<Step>('files')
  const [files, setFiles] = useState<AccountFile[]>([])
  const [choices, setChoices] = useState<Record<string, Choice>>({})
  const [skipped, setSkipped] = useState<string[]>([])
  const [problems, setProblems] = useState<HistoryProblem[] | null>(null)
  const [busy, setBusy] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const moved = useRef(false)
  const { confirmDiscard } = useUnsavedChanges(files.length > 0)
  const write = useSnapshotWrite([monthCloseQuery.queryKey, spendingQuery.queryKey])
  const dryRun = useAdminWrite([])
  useEffect(() => { if (moved.current) heading.current?.focus() }, [step])
  const go = (next: Step) => { moved.current = true; setStep(next) }

  const { history, members, currencies } = state
  const fallback = currencies.includes(familyCurrency) ? familyCurrency : currencies[0] ?? ''
  const reads = files.map(f => {
    const currency = history.accounts[f.account]?.currency ?? currencyOfFile(f, currencies, fallback)
    return { currency, read: f.table && f.columns ? readOperations(f.table, f.columns, { month: null, currency, loanPayments: [], words, decimal: f.decimal }) : null }
  })
  const entries = planEntries(reads.map(r => ({ currency: r.currency, operations: r.read?.operations ?? [] })), context.loans)
  const spans = files.map((_, i) => spanOf(entries, i))
  const through = lastWholeMonth(spans.flatMap(s => s ?? []))
  const loaded = files.map((f, i): LoadedFile => {
    const recorded = history.accounts[f.account]
    const known = recorded && context.balances.find(b => b.name === recorded.name && b.member === recorded.member)
    // the balance of a closed month is there already: counting from it, the past joins the history without a step
    const joined = known && through !== null && through >= known.month && (spans[i]?.first.slice(0, 7) ?? '9') <= known.month ? known : null
    return {
      ...reads[i], file: f, span: spans[i] ?? null, joined,
      account: recorded ?? { name: f.name.trim(), member: f.member, class: f.class, currency: reads[i].currency },
      closing: joined ? closingFrom(entries, i, joined) : parseAmount(f.closing).value,
    }
  })

  const opening = loaded.map((f, i) => balanceAt(entries, i, f.closing ?? 0, ''))
  const first = firstWholeMonth(loaded.flatMap((f, i) => (f.span ? [{ span: f.span, opening: opening[i] }] : [])))
  const limit = history.endsAt ?? history.until
  const last = through !== null && through < limit ? through : limit
  const months = first !== null && through !== null ? monthsBetween(first, last) : []
  const monthSet = new Set(months)
  const standard = useMemo(() => BANK_NAMES.flatMap(key => {
    const name = t(`modules.cashflow.spending.defaults.${key}`).toLowerCase()
    const category = categories.find(c => c.name.trim().toLowerCase() === name)
    return category ? [{ names: t(`data.statements.banks.${key}`), categoryId: category.id }] : []
  }), [categories, t])
  const groups = groupEntries(entries, { categories, links: context.links, loans: context.loans, rates: context.rates, standard, words: { transfer: t('data.statements.words.transfer'), cash: t('data.statements.words.cash') } })

  // an account with nothing on it before its first operation has no balance in the months before it
  const isOpen = (i: number, month: string) => opening[i] !== 0 || month >= (loaded[i].span?.first.slice(0, 7) ?? '')
  const balances = months.map(month => ({ month, values: loaded.map((f, i) => (isOpen(i, month) ? balanceAt(entries, i, f.closing ?? 0, month) : null)) }))
  const totals = totalsOf(entries, groups, choices, categories, months.flatMap(month => loaded.flatMap((_, i) => (isOpen(i, month) ? [{ account: i, month }] : []))))
  const body = { accounts: loaded.map(f => f.account), months: balances, ...totals, links: linksOf(groups, choices) }

  async function check() {
    setBusy(true)
    await dryRun(async () => setProblems((await apiSend<{ problems: HistoryProblem[] }>('/api/month-close/history/preview', 'POST', body)).problems), null, t('data.history.checkFailed'))
    setBusy(false)
  }
  async function load() {
    setBusy(true)
    const done = await write(() => apiSend('/api/month-close/history', 'POST', body), null, t('data.history.importFailed'))
    setBusy(false)
    if (done) onLoaded(months.length)
  }

  return (
    <div className="general-settings statements">
      <h2 ref={heading} tabIndex={-1} className="statements__title">{t('data.statements.title')}</h2>
      <ol className="statements__steps">
        {STEPS.map((key, i) => <li key={key} aria-current={key === step ? 'step' : undefined}>{i + 1}. {t(`data.statements.step.${key}`)}</li>)}
      </ol>
      {step === 'files' && (
        <StatementsFiles files={loaded} members={members} recorded={history.accounts} months={months} endsAt={history.endsAt} hasLoans={context.loans.length > 0}
          onFiles={setFiles} onBack={() => void confirmDiscard().then(ok => { if (ok) onClose() })} onNext={() => go('categories')} />
      )}
      {step === 'categories' && (
        <StatementsCategories groups={groups} entries={entries} months={monthSet} categories={categories} loans={[...new Set(context.loans.map(l => l.name))]}
          choices={choices} skipped={skipped} onChoice={(key, choice) => setChoices(all => ({ ...all, [key]: choice }))} onSkip={key => setSkipped(all => [...all, key])}
          onBack={() => go('files')} onNext={() => { setProblems(null); go('check'); void check() }} />
      )}
      {step === 'check' && (
        <StatementsCheck files={loaded} opening={opening} balances={balances} flows={totals.flows} loans={totals.loans} problems={problems} busy={busy}
          unfinished={through !== null && spans.some(s => s && s.last.slice(0, 7) > last) && !history.endsAt ? capitalize(fmtMonth(spans.flatMap(s => s?.last ?? []).sort().at(-1)!.slice(0, 7))) : null}
          partial={history.accounts.some(a => !loaded.some(f => f.account.name === a.name && f.account.member === a.member))}
          uncategorised={groups.some(g => !g.income && choiceOf(g, choices) === '')} onBack={() => go('categories')} onLoad={() => void load()} />
      )}
    </div>
  )
}
