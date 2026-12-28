import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { apiSend } from '../../lib/api'
import { refreshSnapshot } from '../../lib/useFinanceData'
import { fmtNum } from '../../lib/formatters'
import type { Inflation } from '../../domain/types'
import { tableQuery, useSnapshotWrite } from './adminQuery'
import { saveParameter, type Currency, type Parameter } from './shared'
import { parseDecimal } from './amount'
import { Field } from './ui/Field'
import { NumberInput } from './ui/NumberInput'
import { Select } from './ui/Select'
import { Notice } from '../../components/ui/Notice'
import { useSingleFlight } from './useSingleFlight'

const WRITES = ['parameters', 'currencies'].map(table => tableQuery(table).queryKey)

/**
 * The inflation real growth is measured against. The server takes the official figure of the family currency's country
 * (`official`, from the snapshot); the family may set its own instead, in the currency of the country it spends in.
 * Its own value is the `inflation_rate` parameter (created on the first save); the currency is the `inflation` flag of the
 * currencies table. Every write refreshes the snapshot.
 */
export function InflationSettings({ parameters, currencies, familyCurrency, official, readOnly }: { parameters: Parameter[]; currencies: Currency[]; familyCurrency: string; /** undefined while the snapshot loads or failed */ official: Inflation | null | undefined; readOnly: boolean }) {
  const { t } = useTranslation()
  const send = useSnapshotWrite(WRITES)
  const queryClient = useQueryClient()
  const [run, pending] = useSingleFlight()
  const stored = parameters.find(p => p.key === 'inflation_rate') ?? null
  const flagged = currencies.find(c => Number(c.inflation) === 1) ?? null
  const saved = { text: stored ? String(stored.value) : '', currency: flagged?.code ?? familyCurrency }
  const [draft, setDraft] = useState<typeof saved | null>(null)
  const [choosing, setChoosing] = useState(false)
  const [editing, setEditing] = useState(false)
  const shown = draft ?? saved
  const otherCurrency = choosing || saved.currency !== familyCurrency
  const value = parseDecimal(shown.text)
  const invalid = shown.text !== '' && value === null
  const unchanged = value === stored?.value && shown.currency === flagged?.code
  const valid = value !== null && currencies.some(c => c.code === shown.currency)

  async function save() {
    if (readOnly || !valid || unchanged) return
    await run(async () => {
      const current = queryClient.getQueryData(tableQuery<Parameter>('parameters').queryKey)?.rows.find(p => p.key === 'inflation_rate') ?? stored
      const rows = queryClient.getQueryData(tableQuery<Currency>('currencies').queryKey)?.rows ?? currencies
      const previous = rows.find(c => Number(c.inflation) === 1)
      const next = rows.find(c => c.code === shown.currency)
      if (!next) return
      const done = await send(async () => {
        try {
          if (value !== current?.value) await saveParameter(current, 'inflation_rate', value)
          if (previous?.rowid !== next.rowid) {
            // Clear the old flag first: a failed move leaves none, never two inflation currencies.
            if (previous) await apiSend(`/api/admin/currencies/${previous.rowid}`, 'PUT', { inflation: 0 })
            await apiSend(`/api/admin/currencies/${next.rowid}`, 'PUT', { inflation: 1 })
          }
        } catch (error) {
          // These writes are separate: a partial save has changed the snapshot (the tables are read again by the write itself)
          void refreshSnapshot(queryClient)
          throw error
        }
      }, t('data.params.inflationSaved'), t('data.common.saveFailed'))
      if (done) close()
    })
  }

  function close() {
    setDraft(null)
    setChoosing(false)
    setEditing(false)
  }

  /** Forgets the family's own figure and its currency: the server fills in the official one */
  async function restoreOfficial() {
    if (readOnly || !stored) return
    await run(async () => {
      const done = await send(async () => {
        await apiSend(`/api/admin/parameters/${stored.rowid}`, 'DELETE')
        if (flagged) await apiSend(`/api/admin/currencies/${flagged.rowid}`, 'PUT', { inflation: 0 })
      }, t('data.params.inflationSaved'), t('data.common.saveFailed'))
      if (done) close()
    })
  }

  const own = stored && flagged ? { ratePct: stored.value, currency: flagged.code } : null
  const inUse = own ?? official
  if (readOnly || !editing) return (
    <div>
      {inUse ? <p>{t('data.params.inflationShown', { rate: fmtNum(inUse.ratePct, 3), currency: inUse.currency })}</p>
        : official === null && <Notice tone="warning" title={t('data.general.inflationMissingTitle')}>{t('data.general.inflationMissing')}</Notice>}
      {!own && official?.year && <p className="note note--help">{t('data.general.inflationOfficial', { year: official.year })}</p>}
      {!readOnly && <button type="button" className="link-button" aria-label={`${t('data.general.ownFigure')}: ${t('data.params.inflationInput')}`} onClick={() => setEditing(true)}>{t('data.general.ownFigure')}</button>}
    </div>
  )
  return (
    <form onSubmit={e => { e.preventDefault(); void save() }} aria-label={t('data.params.inflationInput')}>
      <fieldset className="general-fieldset" disabled={pending}>
        <div className="general-fields">
          <Field label={t('data.params.inflationInput')}>
            <NumberInput label={t('data.params.inflationInput')} value={shown.text}
              onChange={text => setDraft({ ...shown, text })} decimals={3} signed invalid={invalid} />
          </Field>
          {otherCurrency && <Field label={t('common.currency')}>
            <Select value={shown.currency} onChange={e => setDraft({ ...shown, currency: e.target.value })}>
              {currencies.map(c => <option key={c.rowid} value={c.code}>{c.code}</option>)}
            </Select>
          </Field>}
        </div>
        <p className="note note--help">{t('data.general.inflationMeaning')}</p>
        {!otherCurrency && <p className="note"><button type="button" className="link-button" onClick={() => setChoosing(true)}>{t('data.general.otherCurrency')}</button></p>}
        <div className="general-actions">
          {stored && <button type="button" className="btn btn--ghost" onClick={() => void restoreOfficial()}>{t('data.general.officialFigure')}</button>}
          <button type="button" className="btn btn--ghost" onClick={close}>{t('common.cancel')}</button>
          <button type="submit" className="btn btn--primary" disabled={!valid || unchanged}>{t('data.common.save')}</button>
        </div>
      </fieldset>
    </form>
  )
}
