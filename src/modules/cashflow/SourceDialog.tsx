// A free source's month: the lines of a card or cash that is not an account, by category, amount and currency (the
// Breakdown screen's "Other sources"). Saving replaces the source's whole month.
import { NAME_MAX } from '../../domain/names'
import { focusInvalid } from '../../pages/admin/ui/focusInvalid'
import { useId, useState } from 'react'
import { IconTrash } from '@tabler/icons-react'
import { useTranslation } from 'react-i18next'
import type { SpendingRecords } from '../../domain/api'
import { monthOf } from '../../domain/dates'
import { prevFinishedMonth } from '../../domain/monthClose'
import type { SpendingCategory } from '../../domain/types'
import { useUnsavedChanges } from '../../lib/useUnsavedChanges'
import { amountText, parseAmount } from '../../pages/admin/amount'
import { UNREAD_DATE } from '../../pages/admin/dateMask'
import { withCurrent } from '../../pages/admin/shared'
import { AmountInput } from '../../pages/admin/ui/AmountInput'
import { Field } from '../../pages/admin/ui/Field'
import { FormDialog } from '../../pages/admin/ui/FormDialog'
import { MonthInput } from '../../pages/admin/ui/MonthInput'
import { Select } from '../../pages/admin/ui/Select'
import { UnitSelect } from '../../pages/admin/ui/UnitSelect'
import { useCategoryTitle } from './spendingWrites'

const P = 'modules.cashflow.spending'

/** A line of the month window; `id` is its own (a removed line must not hand its field's state to the next one) */
interface Line { id: number; category: string; amount: string; currency: string }
export type Source = SpendingRecords['sources'][number]
export type SourceItem = Source['items'][number]
let lastLineId = 0
const makeLine = (category: string, amount: string, currency: string): Line => ({ id: ++lastLineId, category, amount, currency })

/**
 * One source's expense lines for one month: category, amount and currency. Saving replaces the source's whole month, so a
 * month and source that already have totals load their lines (and it says so): what the window holds is what stays.
 */
export function SourceDialog({ ready, categories, currencies, currency, entries, edit, month: startMonth, onSave, onCancel }: {
  ready: boolean
  categories: SpendingCategory[]
  currencies: string[]
  currency: string
  entries: Source[]
  /** The source being edited; none — a new entry */
  edit: Source | null
  /** The month a new entry starts on (YYYY-MM), when the person has chosen it already */
  month?: string
  /** `base` — the stored lines the window started from (none for a new entry): the server refuses the save when they changed */
  onSave: (ym: string, source: string, items: SourceItem[], base: SourceItem[]) => Promise<boolean>
  onCancel: () => void
}) {
  const { t } = useTranslation()
  const title = useCategoryTitle()
  const sourcesId = useId()
  const emptyLine = () => makeLine(String((categories.find(c => c.kind !== 'loan_payment') ?? categories[0])?.id ?? ''), '', currency)
  const entryFor = (iso: string, name: string) => {
    const ym = iso && iso !== UNREAD_DATE ? monthOf(iso) : ''
    return ym ? entries.find(e => e.month === ym && e.source === name.trim()) : undefined
  }
  const linesOf = (e: Source) => e.items.map(i => makeLine(String(i.categoryId), amountText(i.amount), i.currency))
  const [month, setMonth] = useState(edit ? `${edit.month}-01` : startMonth ? `${startMonth}-01` : '')
  const [source, setSource] = useState(edit?.source ?? '')
  const [lines, setLines] = useState<Line[]>(() => (edit && edit.items.length > 0 ? linesOf(edit) : [emptyLine()]))
  const existing = entryFor(month, source)
  const patch = (id: number, change: Partial<Line>) => setLines(ls => ls.map(l => (l.id === id ? { ...l, ...change } : l)))

  /** What a loaded entry replaced: the lines before it and the ones loaded, to give the first back if the match is lost untouched */
  const [prefill, setPrefill] = useState<{ before: Line[]; loaded: Line[] } | null>(null)
  /** The saved entry whose lines the window holds: the edited one, or one a month and source picked loaded */
  const [baseEntry, setBaseEntry] = useState<Source | null>(edit)
  const sameLines = (x: Line[], y: Line[]) => x.length === y.length && x.every((l, i) => l.category === y[i].category && l.amount === y[i].amount && l.currency === y[i].currency)
  const [start] = useState({ month, source, lines })
  const dirty = month !== start.month || source !== start.source || !sameLines(lines, start.lines)
  const { confirmDiscard } = useUnsavedChanges(dirty)

  /**
   * A new month or source. If it names another saved entry, that entry's lines are loaded (the lines typed before are kept
   * aside). If it stops naming one, the lines typed before come back — unless the loaded ones were edited, then the edits stay.
   */
  function pick(nextMonth: string, nextSource: string) {
    const next = entryFor(nextMonth, nextSource)
    if (next && next !== existing) {
      const loaded = linesOf(next)
      setPrefill({ before: prefill?.before ?? lines, loaded })
      setLines(loaded)
      setBaseEntry(next)
    } else if (!next && existing && prefill) {
      if (sameLines(lines, prefill.loaded)) setLines(prefill.before)
      setPrefill(null)
      setBaseEntry(null)
    }
    setMonth(nextMonth)
    setSource(nextSource)
  }

  const [submitted, setSubmitted] = useState(false)
  // a line without an amount is a line not filled in
  const filled = lines.filter(l => l.amount.trim() !== '')
  // one sum per category and currency: the later line of a pair is the repeated one
  const keyOf = (l: Line) => `${l.category}|${l.currency || currency}`
  const repeated = filled.filter((l, i) => filled.findIndex(x => keyOf(x) === keyOf(l)) < i).map(l => l.id)
  // the server takes months up to the last finished one
  const notFinished = !!month && month !== UNREAD_DATE && monthOf(month) > prevFinishedMonth(new Date())

  function submit(): Promise<boolean> | boolean {
    if (!ready) return false
    setSubmitted(true)
    // each refusal is said under its field
    if (month === UNREAD_DATE || !month || notFinished || !source.trim() || filled.some(l => parseAmount(l.amount).invalid) || filled.length === 0 || repeated.length > 0 || filled.some(l => !(l.currency || currency))) {
      focusInvalid()
      return false
    }
    const items = filled.map(l => ({ categoryId: Number(l.category), amount: parseAmount(l.amount).value ?? 0, currency: l.currency || currency }))
    return onSave(monthOf(month), source.trim(), items, baseEntry?.items ?? [])
  }

  return (
    <FormDialog title={t(edit ? `${P}.months.editTitle` : `${P}.months.newTitle`)} description={t(`${P}.months.newText`)} submitLabel={t('data.common.save')} submitDisabled={!ready} onSubmit={submit} onCancel={onCancel} beforeCancel={dirty ? confirmDiscard : undefined}>
      <div className="form-stack">
        <Field label={t(`${P}.months.month`)}>
          <MonthInput label={t(`${P}.months.month`)} value={month} onChange={iso => pick(iso, source)} finished disabled={!!edit} invalid={submitted && notFinished} invalidMessage={submitted && !month ? t(`${P}.months.needMonth`) : undefined} />
        </Field>
        <Field label={t(`${P}.months.source`)} error={submitted && !source.trim() ? t(`${P}.months.needSource`) : undefined}>
          <input className="admin-input" aria-invalid={(submitted && !source.trim()) || undefined} list={sourcesId} maxLength={NAME_MAX} value={source} disabled={!!edit} onChange={e => pick(month, e.target.value)} />
        </Field>
        <datalist id={sourcesId}>{[...new Set(entries.map(e => e.source))].map(s => <option key={s} value={s} />)}</datalist>
        {existing && <p className="note">{t(`${P}.months.replaceNote`)}</p>}
        {lines.map((line, i) => (
          <div key={line.id} className="spending-line" role="group" aria-label={t(`${P}.months.lineN`, { n: i + 1 })}>
            <Field label={t(`${P}.months.category`)}>
              <Select value={line.category} onChange={e => patch(line.id, { category: e.target.value })}>
                {categories.map(c => <option key={c.id} value={c.id}>{title(c)}</option>)}
              </Select>
            </Field>
            <Field label={t(`${P}.manual.amount`)} error={submitted && !(line.currency || currency) ? t('data.close.currencyRequired') : undefined}>
              {/* a currency that left the project stays selectable on the line that holds it */}
              <AmountInput label={t(`${P}.manual.amount`)} value={line.amount} onChange={amount => patch(line.id, { amount })} submitted={submitted} errorLine
                invalid={submitted && (repeated.includes(line.id) || (i === 0 && filled.length === 0))} invalidMessage={repeated.includes(line.id) ? t(`${P}.months.repeated`) : filled.length === 0 ? t(`${P}.months.needLine`) : undefined}
                unitSelect={<UnitSelect label={t('common.currency')} options={withCurrent(line.currency, currencies)} value={line.currency || currency} onChange={v => patch(line.id, { currency: v })} />} />
            </Field>
            {lines.length > 1 && (
              <button type="button" className="icon-btn" aria-label={t('data.common.removeNamed', { name: t(`${P}.months.lineN`, { n: i + 1 }) })}
                title={t(`${P}.months.removeLine`)} onClick={() => setLines(ls => ls.filter(l => l.id !== line.id))}>
                <IconTrash size={18} stroke={2} aria-hidden="true" />
              </button>
            )}
          </div>
        ))}
        <div className="form-actions form-actions--start">
          <button type="button" className="btn btn--ghost" onClick={() => setLines(ls => [...ls, emptyLine()])}>{t(`${P}.months.addLine`)}</button>
        </div>
      </div>
    </FormDialog>
  )
}
