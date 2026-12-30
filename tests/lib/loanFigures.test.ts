// The family's debt in one currency: the rate read off the snapshot's records, whose base values are rounded to the cent.
import { expect, it } from 'vitest'
import type { LoanRow } from '../../src/domain/loans'
import { familyTotals, loanItems } from '../../src/pages/admin/loans/figures'
import { makeSnapshot } from '../helpers/snapshot'

const loan: LoanRow = { rowid: 1, name: 'Car', issue_date: '2026-02-01', principal: 1_000_000, rate: 0, term_months: 100, monthly_payment: 10_000, currency: 'RUB', member: 'Robin', type: 'consumer', status: 'active', payment_day: null, closed_date: null }

it('takes the rate from the largest record of the currency, not from a few coins', () => {
  const base = makeSnapshot()
  const account = (name: string, value: number) => ({ name, member: 'Robin', class: 'bank' as const, currency: 'RUB', value, valueBase: Math.round(value / 90 * 100) / 100 })
  const snapshot = { ...base, baseCurrency: 'USD', capital: { ...base.capital!, loans: [], realEstate: [], accounts: [account('Coins', 2), account('Savings', 900_000)] } }
  expect(familyTotals(loanItems([loan], []), snapshot, new Date('2026-02-10T00:00:00Z')).balance).toBe(11_111)
})
