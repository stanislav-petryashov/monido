// The amounts and the month of the example questions on the Advisor page.
import { convert } from '../../domain/fx'
import type { FinanceSnapshot } from '../../domain/types'

/** Everyday prices in dollars, not the family's figures: the page shows no amounts of the family, so nothing leaks in privacy mode */
const CAR_USD = 20_000
const MORTGAGE_USD = 100_000

/** One significant digit: 1,873,000 → 2,000,000 */
const roundPrice = (value: number) => Number(value.toPrecision(1))

/** The examples' prices as round amounts of the family's currency at today's rate; without a rate they stay in dollars */
export function examplePrices({ baseCurrency, rates }: Pick<FinanceSnapshot, 'baseCurrency' | 'rates'>): { car: number; mortgage: number; currency: string } {
  const price = (usd: number) => convert(usd, 'USD', baseCurrency, rates ? { [baseCurrency]: rates.perUsd } : {})
  const car = price(CAR_USD), mortgage = price(MORTGAGE_USD)
  if (car === null || mortgage === null) return { car: CAR_USD, mortgage: MORTGAGE_USD, currency: 'USD' }
  return { car: roundPrice(car), mortgage: roundPrice(mortgage), currency: baseCurrency }
}

/** The month a statement would be about: the first one still open, else the last closed one, else the snapshot's own */
export const exampleMonth = ({ asOf }: Pick<FinanceSnapshot, 'asOf'>): string => asOf.openMonths[0] ?? asOf.closedMonth ?? asOf.today.slice(0, 7)
