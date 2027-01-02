import { t } from '../../i18n/client'
import { nameFields } from '../../lib/api'

/** The stored fields by the names their forms give them (translation keys of the records chunk): the journal and the server's errors */
export const FIELD_LABELS: Record<string, string> = {
  name: 'data.field.name', member: 'data.field.owner', date: 'data.field.date', month: 'data.field.month',
  currency: 'common.currency', amount: 'data.field.amount', balance: 'data.field.balance',
  active_income: 'data.field.active', passive_income: 'data.field.passive', expense: 'data.field.expense',
  value: 'data.journal.human.value', valuation_year: 'modules.real_estate.field.year', notes: 'modules.real_estate.field.notes',
  purchase_date: 'modules.real_estate.field.purchase_date', purchase_price: 'modules.real_estate.field.purchase_price',
  purchase_currency: 'common.currency', target: 'data.journal.human.target', current: 'data.journal.human.current',
  reserve: 'data.journal.human.reserve', goals: 'data.journal.table.goals', commitments: 'data.journal.human.commitments',
  principal: 'data.loans.field.principal', monthly_payment: 'data.loans.field.monthly_payment',
  new_payment: 'data.loans.ep.newPayment', principal_credit: 'data.loans.ep.credited',
  rate: 'data.loans.field.rate', term_months: 'data.loans.field.term_months',
  issue_date: 'data.loans.field.issue_date', payment_day: 'data.loans.field.payment_day', secured_by: 'data.loans.field.secured_by',
  available: 'data.journal.human.available', enabled: 'data.journal.human.enabled',
  bank: 'data.journal.human.account', source: 'data.journal.human.source', loan_name: 'data.journal.human.loan',
  category_id: 'data.journal.human.category', kind: 'data.journal.human.kind', flow: 'data.journal.human.flow', one_off: 'modules.cashflow.flows.categories.oneOffLabel',
}

nameFields(field => (Object.hasOwn(FIELD_LABELS, field) ? t(FIELD_LABELS[field]) : field))
