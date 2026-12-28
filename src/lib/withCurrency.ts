import { useTranslation } from 'react-i18next'
import { useSeveralCurrencies } from './useFinanceData'

/** Adds the currency's code to a caption or a table heading («Balance, EUR») while the family has more than one; for screens with the `records` texts. */
export function useWithCurrency(): (label: string, currency: string) => string {
  const { t } = useTranslation()
  const several = useSeveralCurrencies()
  return (label, currency) => several ? t('data.field.inCurrency', { label, currency }) : label
}
