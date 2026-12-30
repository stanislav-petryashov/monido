import { useId, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'
import { BarList } from '../../../components/cards/BarList'
import type { Valuation, ValuationChange } from '../../../domain/realEstate'
import { fmtNum, fmtPct } from '../../../lib/formatters'
import { PRIVACY_MASK, useMoney, usePrivacy } from '../../../lib/privacy'
import { parseAmount } from '../../../pages/admin/amount'
import { AmountInput } from '../../../pages/admin/ui/AmountInput'
import { Field } from '../../../pages/admin/ui/Field'
import { RowMenu } from '../../../pages/admin/ui/RowMenu'
import { CurrencyUnit } from './fields'
import { useSignedMoney } from './money'

type Fields = Record<string, string>

/** A stored valuation row with its change */
export type TableValuation = ValuationChange<Valuation & { rowid: number; notes: string | null }>

interface ValuationEditorProps {
  data: Fields
  setData: Dispatch<SetStateAction<Fields>>
  currencies: string[]
  saving: boolean
  submitDisabled?: boolean
  /** The valuation the typed one is compared with, and the purchase; null — no live line (an edit) */
  compare: { year: number; value: number; currency: string; price: number; priceCurrency: string } | null
  /** The value's placeholder: the last valuation */
  placeholder?: number
  saveLabel: string
  onSave: () => void
  onCancel: () => void
}

/**
 * A valuation's fields in a well over the list: year, value with its currency inside, currency, note; with a compared
 * valuation a live line — the change against it and since purchase. Enter in a field saves, Escape cancels.
 */
export function ValuationEditor({ data, setData, currencies, saving, submitDisabled, compare, placeholder, saveLabel, onSave, onCancel }: ValuationEditorProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const money = useMoney()
  const signedMoney = useSignedMoney()
  const liveId = useId()
  const set = (f: string) => (value: string) => setData(d => ({ ...d, [f]: value }))
  const currency = data['currency'] ?? ''
  const typed = parseAmount(data['value'] ?? '').value
  const live = !compare ? null : typed === null || compare.currency !== currency
    ? t('modules.real_estate.live.last', { year: compare.year, value: money(compare.value, compare.currency) })
    : [
      t('modules.real_estate.live.change', { year: compare.year, change: signedMoney(typed - compare.value, currency), pct: compare.value ? fmtPct(((typed - compare.value) / compare.value) * 100, { sign: true }) : '' }),
      ...(compare.priceCurrency === currency ? [t('modules.real_estate.live.since', { change: signedMoney(typed - compare.price, currency) })] : []),
    ].join('; ')
  return (
    <div className="re-editor" onKeyDown={e => {
          if (e.key === 'Escape') { e.preventDefault(); onCancel() }
          else if (e.key === 'Enter' && !e.defaultPrevented && e.target instanceof HTMLInputElement) { e.preventDefault(); onSave() }
        }}>
          <fieldset className="re-editor__fields" disabled={saving}>
            <Field label={t('modules.real_estate.field.year')}>
              <input className="admin-input admin-input--num" inputMode="numeric" value={data['valuation_year'] ?? ''} onChange={e => set('valuation_year')(e.target.value)} />
            </Field>
            <Field label={t('modules.real_estate.field.value')}>
              <AmountInput label={t('modules.real_estate.field.value')} unit={currency || undefined} value={data['value'] ?? ''} onChange={set('value')} autoFocus
                describedBy={live ? liveId : undefined} placeholder={placeholder === undefined ? undefined : hidden ? PRIVACY_MASK : fmtNum(placeholder, 0)}
                unitSelect={<CurrencyUnit label={t('common.currency')} value={currency} currencies={currencies} onChange={set('currency')} />} />
            </Field>
            <div className="re-editor__note">
              <Field label={t('modules.real_estate.field.notes')}>
                <input className="admin-input" value={data['notes'] ?? ''} onChange={e => set('notes')(e.target.value)} />
              </Field>
            </div>
          </fieldset>
          <div className="form-actions">
            {live && <span id={liveId} className="re-editor__live" aria-live="polite">{live}</span>}
            <button type="button" className="btn btn--ghost" disabled={saving} onClick={onCancel}>{t('common.cancel')}</button>
            <button type="button" className="btn btn--primary" disabled={saving || submitDisabled} onClick={onSave}>{saveLabel}</button>
          </div>
    </div>
  )
}

interface YearValuesProps {
  /** Newest first */
  valuations: TableValuation[]
  /** The open editor: a new valuation, or the one of `rowid`, whose row it replaces */
  editor: { rowid: number | null; form: ReactNode } | null
  /** The rows' actions; null — none (a viewer) */
  actions: { edit: (v: TableValuation) => void; remove: (v: TableValuation) => void } | null
}

/** «Value by year»: a bar per year against the largest value, the change on the one before in percent; a press edits the year, «···» deletes it too. */
export function YearValues({ valuations, editor, actions }: YearValuesProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const titleId = useId()
  /** Bars compare only values of one currency */
  const largest = (currency: string) => Math.max(...valuations.filter(v => v.currency === currency).map(v => v.value))
  const rows = valuations.filter(v => v.rowid !== editor?.rowid).map(v => ({
    key: v.rowid,
    name: <>{actions ? <button type="button" className="row-press" aria-label={t('modules.real_estate.editYear', { year: v.year })} onClick={() => actions.edit(v)}>{v.year}</button> : v.year}{v.notes && <span className="note">{v.notes}</span>}</>,
    pct: v.value / largest(v.currency) * 100,
    value: money(v.value, v.currency),
    note: v.againstPurchase && v.change === 0 ? t('modules.real_estate.years.price') : v.pct !== null && fmtPct(v.pct, { sign: true, digits: 0, preserveNonzero: true }),
    action: actions && <RowMenu label={String(v.year)} items={[
      { label: t('data.common.edit'), onSelect: () => actions.edit(v) },
      { label: t('data.common.delete'), danger: true, onSelect: () => actions.remove(v) },
    ]} />,
  }))
  return (
    <section className="admin-panel" aria-labelledby={titleId}>
      <div className="panel-head"><h2 className="panel-title" id={titleId}>{t('modules.real_estate.years.title')}</h2></div>
      {editor?.form}
      {rows.length > 0 ? <BarList rows={rows} /> : !editor && <p className="empty">{t('modules.real_estate.noValuations')}</p>}
    </section>
  )
}
