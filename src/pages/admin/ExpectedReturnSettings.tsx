import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useQueryClient } from '@tanstack/react-query'
import { ANNUAL_RETURN, MAX_EXPECTED_RETURN_PCT } from '../../domain/goals'
import { fmtNum } from '../../lib/formatters'
import { tableQuery, useSnapshotWrite } from './adminQuery'
import { apiSend } from '../../lib/api'
import { saveParameter, type Parameter } from './shared'
import { parseDecimal } from './amount'
import { Field } from './ui/Field'
import { NumberInput } from './ui/NumberInput'
import { useSingleFlight } from './useSingleFlight'

const WRITES = [tableQuery('parameters').queryKey]
const DEFAULT_PCT = ANNUAL_RETURN * 100

/**
 * The yearly return the family expects from what the independence goal holds: the `expected_return` parameter (created on
 * the first save, deleted when the field is emptied; 8% without it, expectedReturn). The goal's forecast grows at it and its band is it ∓ 3 points. Every
 * write refreshes the snapshot.
 */
export function ExpectedReturnSettings({ parameters, readOnly }: { parameters: Parameter[]; readOnly: boolean }) {
  const { t } = useTranslation()
  const send = useSnapshotWrite(WRITES)
  const queryClient = useQueryClient()
  const [run, pending] = useSingleFlight()
  const stored = parameters.find(p => p.key === 'expected_return') ?? null
  const saved = stored ? String(stored.value) : ''
  const [draft, setDraft] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const shown = draft ?? saved
  const value = parseDecimal(shown)
  const invalid = shown !== '' && (value === null || value < 0 || value > MAX_EXPECTED_RETURN_PCT)
  const changed = shown !== saved
  const valid = shown === '' ? stored !== null : value !== null && !invalid && value !== stored?.value

  async function save() {
    if (readOnly || !valid || !changed) return
    await run(async () => {
      const current = queryClient.getQueryData(tableQuery<Parameter>('parameters').queryKey)?.rows.find(p => p.key === 'expected_return') ?? stored
      const done = await send(() => value === null && current ? apiSend(`/api/admin/parameters/${current.rowid}`, 'DELETE') : saveParameter(current, 'expected_return', value), t('data.params.returnSaved'), t('data.common.saveFailed'))
      if (done) close()
    })
  }

  function close() {
    setDraft(null)
    setEditing(false)
  }

  if (readOnly || !editing) return (
    <div>
      <p>{t('data.params.returnShown', { rate: fmtNum(stored ? stored.value : DEFAULT_PCT, 1) })}</p>
      <p className="note note--help">{t('data.params.returnMeaning', { rate: fmtNum(DEFAULT_PCT, 0) })}</p>
      {!readOnly && <button type="button" className="link-button" aria-label={`${t('data.general.ownFigure')}: ${t('data.params.returnInput')}`} onClick={() => setEditing(true)}>{t('data.general.ownFigure')}</button>}
    </div>
  )
  return (
    <form onSubmit={e => { e.preventDefault(); void save() }} aria-label={t('data.params.returnInput')}>
      <fieldset className="general-fieldset" disabled={pending}>
        <div className="general-fields">
          <Field label={t('data.params.returnInput')}>
            <NumberInput label={t('data.params.returnInput')} value={shown}
              onChange={setDraft} decimals={1} invalid={invalid} invalidMessage={t('data.params.returnInvalid', { max: MAX_EXPECTED_RETURN_PCT })} />
          </Field>
        </div>
        <p className="note note--help">{t('data.params.returnMeaning', { rate: fmtNum(DEFAULT_PCT, 0) })}</p>
        <div className="general-actions">
          <button type="button" className="btn btn--ghost" onClick={close}>{t('common.cancel')}</button>
          <button type="submit" className="btn btn--primary" disabled={!valid || !changed}>{t('data.common.save')}</button>
        </div>
      </fieldset>
    </form>
  )
}
