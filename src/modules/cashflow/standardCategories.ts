// The standard categories: added by the server when the first-run setup ends, and by "Add standard categories" for the ones a family lacks.
import type { CategoryFlow } from '../../domain/types'

/** `key`: the locale key of the name, `modules.cashflow.spending.defaults.<key>` */
export interface StandardCategory { key: string; flow: CategoryFlow; kind?: 'mandatory' | 'optional'; oneOff?: boolean }

/** In the order they are added */
export const STANDARD_CATEGORIES: readonly StandardCategory[] = [
  ...['housing', 'utilities', 'communications', 'groceries', 'transport', 'health', 'children', 'insurance'].map(key => ({ key, flow: 'expense' as const, kind: 'mandatory' as const })),
  ...['cafes', 'entertainment', 'shopping', 'home', 'beauty', 'education', 'travel', 'other'].map(key => ({ key, flow: 'expense' as const, kind: 'optional' as const })),
  // income: a salary and a business are active, a bonus is active and does not repeat; dividends, interest, rent and benefits (a pension too) are passive
  ...['salary', 'business'].map(key => ({ key, flow: 'active' as const })),
  { key: 'bonus', flow: 'active' as const, oneOff: true },
  { key: 'other_income', flow: 'active' as const },
  ...['dividends', 'interest', 'rent', 'benefits'].map(key => ({ key, flow: 'passive' as const })),
]
