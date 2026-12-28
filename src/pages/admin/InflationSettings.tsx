import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { apiSend } from '../../lib/api'
import { refreshSnapshot } from '../../lib/useFinanceData'
import { fmtNum } from '../../lib/formatters'
import { tableQuery, useSnapshotWrite } from './adminQuery'
import { saveParameter, type Currency, type Parameter } from './shared'
import { parseDecimal } from './amount'
import { Field } from './ui/Field'
import { NumberInput } from './ui/NumberInput'
import { Select } from './ui/Select'
import { Notice } from '../../components/ui/Notice'
import { useSingleFlight } from './useSingleFlight'

/** Inflation by country, % a year */
const IMF_URL = 'https://www.imf.org/external/datamapper/PCPIPCH'
const WRITES = ['parameters', 'currencies'].map(table => tableQuery(table).queryKey)

/**
 * The inflation real growth is measured against, and its currency: inflation belongs to the country the family spends
 * in, so it is entered once, in that country's currency: the family's own unless another is chosen. No default rate: until
 * it is set, there is no real growth.
 * The value is the `inflation_rate` parameter (created on the first save); the currency is the `inflation` flag of the
 * currencies table. Every write refreshes the snapshot.
 */
export function InflationSettings({ parameters, currencies, familyCurrency, readOnly }: { parameters: Parameter[]; currencies: Currency[]; familyCurrency: string; readOnly: boolean }) {
  const { t } = useTranslation()
  const send = useSnapshotWrite(WRITES)
  const queryClient = useQueryClient()
  const [run, pending] = useSingleFlight()
  const stored = parameters.find(p => p.key === 'inflation_rate') ?? null
  const flagged = currencies.find(c => Number(c.inflation) === 1) ?? null
  const saved = { text: stored ? String(stored.value) : '', currency: flagged?.code ?? familyCurrency }
  const [draft, setDraft] = useState<typeof saved | null>(null)
  const [choosing, setChoosing] = useState(false)
  const shown = draft ?? saved
  const otherCurrency = choosing || saved.currency !== familyCurrency
  const value = parseDecimal(shown.text)
  const invalid = shown.text !== '' && value === null
  const changed = shown.text !== saved.text || shown.currency !== saved.currency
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
      if (done) setDraft(null)
    })
  }

  if (readOnly) return <p className="note note--help">{stored && flagged ? t('data.params.inflationShown', { rate: fmtNum(stored.value, 3), currency: flagged.code }) : t('data.general.inflationMissingTitle')}</p>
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
        <p className="note note--help">{t('data.general.inflationMeaning')} <a className="link-accent" href={IMF_URL} target="_blank" rel="noopener noreferrer">{t('data.general.imf')}</a></p>
        {!otherCurrency && <p className="note"><button type="button" className="link-button" onClick={() => setChoosing(true)}>{t('data.general.otherCurrency')}</button></p>}
        {!stored || !flagged ? <Notice tone="warning" title={t('data.general.inflationMissingTitle')}>{t('data.general.inflationMissing')}</Notice> : null}
        {(changed || (stored && !flagged)) && <div className="general-actions">
          {changed && <button type="button" className="btn btn--ghost" onClick={() => setDraft(null)}>{t('common.cancel')}</button>}
          <button type="submit" className="btn btn--primary" disabled={!valid || unchanged}>{t('data.common.save')}</button>
        </div>}
      </fieldset>
    </form>
  )
}
