import { useRef, useState, type ChangeEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Disclosure, DisclosureGroup } from '../../components/ui/Disclosure'
import { Notice } from '../../components/ui/Notice'
import { round2 } from '../../domain/fx'
import { directionOf, type SpendingCategory } from '../../domain/types'
import { currentLanguage } from '../../i18n/client'
import { fmtMonth } from '../../lib/formatters'
import type { DecimalMark } from '../../lib/historySheet'
import { useMoney } from '../../lib/privacy'
import {
  columnsReady, decodeStatement, guessColumns, hasMinus, readOperations, readStatementTable, valuesOf,
  type Operation, type StatementColumns, type StatementTable, type StatementWords,
} from '../../lib/statementFile'
import { Field } from './ui/Field'
import { FormDialog } from './ui/FormDialog'
import { Select } from './ui/Select'

/** What a statement gives the account's row: its flows, and its lines by category */
export interface StatementResult { active: number; passive: number; expense: number; items: { categoryId: number; amount: number }[] }

interface StatementDialogProps {
  account: string
  currency: string
  month: string
  categories: SpendingCategory[]
  /** The month's loan payments in the account's currency: Monido keeps them apart from an account's expenses */
  loanPayments: number[]
  /** The account already has income, expenses or lines by category: the statement takes their place */
  replaces: boolean
  onApply: (result: StatementResult) => void
  onCancel: () => void
}

/** Where an operation goes: a category's id, counted without one, or left out */
type Choice = string
const NONE: Choice = ''
const SKIP: Choice = 'skip'
const REASONS = ['ownTransfer', 'loan', 'failed'] as const
const LEFT_OUT = ['otherMonths', 'otherCurrency', 'unread'] as const

/**
 * A bank's statement (CSV) turned into an account's income and expenses for the month being closed. The file is read in the
 * browser and never sent. The columns are guessed and can be corrected; the operations are grouped by the bank's
 * category, each group and each operation goes to a category, is counted without one, or is left out. Nothing is filled in before the button.
 */
export function StatementDialog({ account, currency, month, categories, loanPayments, replaces, onApply, onCancel }: StatementDialogProps) {
  const { t } = useTranslation()
  const masked = useMoney()
  const money = (v: number) => masked(v, currency, { cents: true })
  const word = (key: keyof StatementWords) => t(`data.statement.words.${key}`)
  const words: StatementWords = { amount: word('amount'), expense: word('expense'), text: word('text'), category: word('category'), ownTransfer: word('ownTransfer'), failed: word('failed') }
  const [file, setFile] = useState<{ name: string; table: StatementTable | null } | null>(null)
  const [columns, setColumns] = useState<StatementColumns | null>(null)
  const [decimal, setDecimal] = useState<DecimalMark | undefined>()
  const [groupChoice, setGroupChoice] = useState<Record<string, Choice>>({})
  const [ownChoice, setOwnChoice] = useState<Record<number, Choice>>({})
  const table = file?.table ?? null
  /** The latest choice of a file: an older read that ends later is dropped */
  const picks = useRef(0)

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0]
    e.target.value = ''
    if (!picked) return
    const current = ++picks.current
    // the file before is gone at once: its amounts must not be filled in while the new one is read
    setFile(null)
    setColumns(null)
    // a file that cannot be opened says the same as one without operations
    const bytes = await picked.arrayBuffer().catch(() => new ArrayBuffer(0))
    if (current !== picks.current) return
    const read = readStatementTable(decodeStatement(bytes, currentLanguage() === 'ru-RU' ? 'windows-1251' : 'windows-1252'))
    setFile({ name: picked.name, table: read })
    setColumns(read && guessColumns(read, currency, words))
    setDecimal(undefined)
    setGroupChoice({})
    setOwnChoice({})
  }
  const patch = (change: Partial<StatementColumns>) => {
    setColumns(c => {
      if (!c || !table) return c
      const next = { ...c, ...change }
      // another amount column has its own signs, another column of kinds its own words
      if ('amount' in change) next.minus = hasMinus(table, next.amount) ? 'expense' : null
      if ('type' in change) next.typeExpense = ''
      return next
    })
    // the mark was chosen for the amounts of the column before
    if ('amount' in change || 'expense' in change) setDecimal(undefined)
    setGroupChoice({})
    setOwnChoice({})
  }

  const ready = !!columns && columnsReady(columns)
  const read = table && columns && ready ? readOperations(table, columns, { month, currency, loanPayments, words, decimal }) : null
  const offered = (income: boolean) => categories.filter(c => c.kind !== 'loan_payment' && (directionOf(c.flow) === 'income') === income)

  const groups = new Map<string, { key: string; name: string; income: boolean; operations: Operation[] }>()
  for (const op of read?.operations ?? []) {
    const income = op.amount > 0
    const key = JSON.stringify([income, op.category])
    if (!groups.has(key)) groups.set(key, { key, name: op.category, income, operations: [] })
    groups.get(key)!.operations.push(op)
  }
  // a bank's category named like one of the family's is that one
  const groupValue = (g: { key: string; name: string; income: boolean }): Choice =>
    groupChoice[g.key] ?? String(offered(g.income).find(c => c.name.trim().toLowerCase() === g.name.trim().toLowerCase())?.id ?? NONE)
  const choiceOf = (g: { key: string; name: string; income: boolean }, op: Operation): Choice => ownChoice[op.id] ?? (op.skip ? SKIP : groupValue(g))

  const totals: StatementResult = { active: 0, passive: 0, expense: 0, items: [] }
  const listed = [...groups.values()].map(g => {
    let counted = 0
    for (const op of g.operations) {
      const choice = choiceOf(g, op)
      if (choice === SKIP) continue
      const amount = Math.abs(op.amount)
      counted = round2(counted + amount)
      const category = categories.find(c => String(c.id) === choice)
      const flow = category?.flow ?? (g.income ? 'active' : 'expense')
      totals[flow] = round2(totals[flow] + amount)
      if (!category) continue
      const item = totals.items.find(i => i.categoryId === category.id)
      if (item) item.amount = round2(item.amount + amount)
      else totals.items.push({ categoryId: category.id, amount })
    }
    return { ...g, counted, size: g.operations.reduce((sum, op) => sum + Math.abs(op.amount), 0) }
  }).sort((a, b) => Number(b.income) - Number(a.income) || b.size - a.size)

  const skipped = (reason: Operation['skip']) => listed.flatMap(g => g.operations.filter(op => op.skip === reason && choiceOf(g, op) === SKIP)).length
  const notes = read ? [
    ...LEFT_OUT.filter(key => read[key] > 0).map(key => t(`data.statement.leftOut.${key}`, { count: read[key], month: fmtMonth(month), currency })),
    ...REASONS.map(reason => [reason, skipped(reason)] as const).filter(([, count]) => count > 0).map(([reason, count]) => t(`data.statement.leftOut.${reason}`, { count })),
  ] : []

  const categorySelect = (label: string, income: boolean, value: Choice, onChange: (next: Choice) => void) => (
    <Select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      <option value={NONE}>{t('data.statement.noCategory')}</option>
      {offered(income).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      <option value={SKIP}>{t('data.statement.skip')}</option>
    </Select>
  )
  const columnField = (key: 'date' | 'amount' | 'expense' | 'type' | 'text' | 'category', required = false) => table && columns && (
    <Field label={t(`data.statement.column.${key}`)}>
      <Select value={columns[key]} onChange={e => patch({ [key]: Number(e.target.value) })}>
        {(!required || columns[key] < 0) && <option value={-1}>{t(required ? 'data.statement.choose' : 'data.statement.noColumn')}</option>}
        {table.header.map((name, i) => <option key={i} value={i}>{name}</option>)}
      </Select>
    </Field>
  )

  return (
    <FormDialog title={t('data.statement.title', { account })} description={t('data.statement.text', { month: fmtMonth(month) })}
      submitLabel={t('data.statement.apply')} submitDisabled={!read || read.operations.length === 0} onCancel={onCancel}
      onSubmit={() => { onApply(totals); return true }}>
      <div className="form-actions form-actions--start">
        <label className="btn btn--ghost">
          {t(file ? 'data.statement.otherFile' : 'data.history.file')}
          <input type="file" accept=".csv,.tsv,.txt,text/csv,text/plain" className="sr-only" onChange={e => void pick(e)} />
        </label>
        {file && <span className="note">{file.name}</span>}
      </div>
      {file && !table && <Notice tone="warning">{t('data.statement.unreadable')}</Notice>}

      {table && columns && (
        <Disclosure key={file!.name} variant="inline" title={t('data.statement.columns')} initiallyOpen={!ready}>
          <div className="form-grid">
            {columnField('date', true)}
            {columnField('amount', true)}
            {columnField('expense')}
            {columns.expense < 0 && columnField('type')}
            {columns.expense < 0 && columns.type >= 0 && (
              <Field label={t('data.statement.typeExpense')}>
                <Select value={columns.typeExpense} onChange={e => patch({ typeExpense: e.target.value })}>
                  <option value="">{t('data.statement.choose')}</option>
                  {valuesOf(table, columns.type).map(v => <option key={v} value={v}>{v}</option>)}
                </Select>
              </Field>
            )}
            {columns.expense < 0 && columns.type < 0 && columns.amount >= 0 && (
              <Field label={t('data.statement.sign')}>
                <Select value={columns.minus ?? ''} onChange={e => patch({ minus: e.target.value as 'expense' | 'income' })}>
                  {columns.minus === null && <option value="">{t('data.statement.choose')}</option>}
                  <option value="expense">{t(hasMinus(table, columns.amount) ? 'data.statement.minusExpense' : 'data.statement.allIncome')}</option>
                  <option value="income">{t(hasMinus(table, columns.amount) ? 'data.statement.minusIncome' : 'data.statement.allExpense')}</option>
                </Select>
              </Field>
            )}
            {columnField('text')}
            {columnField('category')}
          </div>
        </Disclosure>
      )}
      {(read?.decimal === 'ambiguous' || decimal) && (
        <Field label={t('data.history.decimalAsk')}>
          <Select value={decimal ?? ''} onChange={e => setDecimal(e.target.value as DecimalMark)}>
            {!decimal && <option value="">{t('data.statement.choose')}</option>}
            <option value=",">{t('data.history.decimalComma')}</option>
            <option value=".">{t('data.history.decimalDot')}</option>
          </Select>
        </Field>
      )}

      {read && read.decimal !== 'ambiguous' && (
        <>
          {notes.length > 0 && <Notice tone="neutral"><ul className="statement-skipped">{notes.map(n => <li key={n}>{n}</li>)}</ul></Notice>}
          {listed.length > 0 && (
            <>
              <p className="note note--help">{t('data.statement.check')}</p>
              <DisclosureGroup>
                {listed.map(g => {
                  const name = g.name || t(g.income ? 'charts.income' : 'data.field.expense')
                  return (
                    <Disclosure key={g.key} titleAs="h3" title={name} hint={`${g.income ? '+' : '−'}${money(g.counted)}`}>
                      <Field label={t('data.statement.groupCategory')}>
                        {categorySelect(t('data.statement.groupCategory'), g.income, groupValue(g), next => setGroupChoice(all => ({ ...all, [g.key]: next })))}
                      </Field>
                      <ul className="statement-operations">
                        {g.operations.map(op => (
                          <li key={op.id}>
                            <span className="statement-operations__text">{op.text}<span className="note">{op.date}</span></span>
                            <span className="num">{money(Math.abs(op.amount))}</span>
                            {categorySelect(`${op.text}, ${op.date}`, g.income, choiceOf(g, op), next => setOwnChoice(all => ({ ...all, [op.id]: next })))}
                          </li>
                        ))}
                      </ul>
                    </Disclosure>
                  )
                })}
              </DisclosureGroup>
            </>
          )}
          <p role="status">{listed.length > 0
            ? t('data.statement.totals', { income: money(round2(totals.active + totals.passive)), expense: money(totals.expense) })
            : t('data.statement.none', { month: fmtMonth(month) })}</p>
          {listed.length > 0 && <p className="note note--help">{t(replaces ? 'data.statement.replaces' : 'data.statement.balance')}</p>}
        </>
      )}
    </FormDialog>
  )
}
