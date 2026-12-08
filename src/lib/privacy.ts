import { createContext, useContext } from 'react'
import { fmtCurrency, fmtCurrencyCents, fmtMoney } from './formatters'
import { readItem, writeItem } from './storage'

/** What a hidden amount is drawn as. */
export const PRIVACY_MASK = '•••'

/** The localStorage key of privacy mode: per browser, not a family setting. @public */
export const PRIVACY_STORAGE_KEY = 'fc.privacy'

export function readStoredPrivacy(): boolean {
  return readItem('local', PRIVACY_STORAGE_KEY) === '1'
}

export function storePrivacy(hidden: boolean): void {
  writeItem('local', PRIVACY_STORAGE_KEY, hidden ? '1' : null)
}

interface PrivacyState {
  hidden: boolean
  toggle: () => void
}

export const PrivacyContext = createContext<PrivacyState>({ hidden: false, toggle: () => {} })

/** Privacy mode: while `hidden`, the dashboard draws money as PRIVACY_MASK (the shared `fmt` does it). */
export function usePrivacy(): PrivacyState { return useContext(PrivacyContext) }

/**
 * An amount as a screen draws it, PRIVACY_MASK in privacy mode: whole units in `currency` (`fmtCurrency`: totals, list rows,
 * KPIs), to the cent with `cents` (`fmtCurrencyCents`: one stored figure on its own record or entry screen), two decimals
 * without a currency (`fmtMoney`).
 */
export function useMoney(): (value: number, currency?: string, options?: { cents?: boolean }) => string {
  const { hidden } = usePrivacy()
  return (value, currency, options) => hidden ? PRIVACY_MASK
    : currency === undefined ? fmtMoney(value) : options?.cents ? fmtCurrencyCents(value, currency) : fmtCurrency(value, currency)
}
