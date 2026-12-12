import { useTranslation } from 'react-i18next'
import { apiSend } from '../../lib/api'
import { PARAMETER_WRITES, useAdminWrite } from './adminQuery'
import type { Currency } from './shared'
import { TagList } from './ui/TagList'
import { CurrencyCombobox } from './ui/CurrencyCombobox'

export interface CurrenciesBlockProps {
  currencies: Currency[]
  inputLabel?: string
  readOnly?: boolean
  /** The family currency: its tag comes first without "×", with balanced tag padding */
  lockedCode?: string
  lockedLabel?: string
}

/** The project's currencies as tags with the search that adds one: POST/DELETE /api/admin/currencies */
export function CurrenciesBlock({ currencies, inputLabel, readOnly = false, lockedCode, lockedLabel }: CurrenciesBlockProps) {
  const { t } = useTranslation()
  const write = useAdminWrite(PARAMETER_WRITES)

  /** The combobox has checked the code: three Latin letters. False — the write failed, the field keeps the text */
  function addCurrency(code: string): Promise<boolean> {
    return write(() => apiSend('/api/admin/currencies', 'POST', { code }), [t('data.params.currencyAdded'), code], t('data.common.saveFailed'))
  }

  async function deleteCurrency(rowid: number) {
    await write(() => apiSend(`/api/admin/currencies/${rowid}`, 'DELETE'), t('data.params.currencyDeleted'), t('data.common.deleteFailed'))
  }

  const label = t('data.params.currencies')
  const adder = <CurrencyCombobox inputLabel={inputLabel} label={label} exclude={currencies.map(c => c.code)} onPick={addCurrency} />
  // the family currency comes first; without one the list keeps its order
  const tags = [...currencies.filter(c => c.code === lockedCode), ...currencies.filter(c => c.code !== lockedCode)]
    .map(c => ({ key: c.rowid, text: c.code, note: c.code === lockedCode ? lockedLabel : undefined, fixed: c.code === lockedCode }))
  return <TagList label={label} tags={tags} readOnly={readOnly} onRemove={key => deleteCurrency(Number(key))} adder={adder} />
}
