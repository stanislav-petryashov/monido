import { useTranslation } from 'react-i18next'
import { Disclosure } from '../../components/ui/Disclosure'
import type { DecimalMark } from '../../lib/historySheet'
import { columnsReady, hasMinus, valuesOf, type StatementColumns, type StatementTable } from '../../lib/statementFile'
import { Field } from './ui/Field'
import { Select } from './ui/Select'

interface StatementFormatProps {
  table: StatementTable
  columns: StatementColumns
  /** The amounts read two ways: the person says which mark splits the decimals */
  ambiguous: boolean
  decimal: DecimalMark | undefined
  /** `amounts`: another column of amounts, so the mark chosen for the one before no longer holds */
  onColumns: (columns: StatementColumns, amounts: boolean) => void
  onDecimal: (mark: DecimalMark) => void
}

/** How a statement file is read: the guessed columns, folded while they are enough, and the decimal mark when the amounts leave it open. */
export function StatementFormat({ table, columns, ambiguous, decimal, onColumns, onDecimal }: StatementFormatProps) {
  const { t } = useTranslation()
  const patch = (change: Partial<StatementColumns>) => {
    const next = { ...columns, ...change }
    // another amount column has its own signs, another column of kinds its own words
    if ('amount' in change) next.minus = hasMinus(table, next.amount) ? 'expense' : null
    if ('type' in change) next.typeExpense = ''
    onColumns(next, 'amount' in change || 'expense' in change)
  }
  const columnField = (key: 'date' | 'amount' | 'expense' | 'type' | 'text' | 'category', required = false) => (
    <Field label={t(`data.statement.column.${key}`)}>
      <Select value={columns[key]} onChange={e => patch({ [key]: Number(e.target.value) })}>
        {(!required || columns[key] < 0) && <option value={-1}>{t(required ? 'data.statement.choose' : 'data.statement.noColumn')}</option>}
        {table.header.map((name, i) => <option key={i} value={i}>{name}</option>)}
      </Select>
    </Field>
  )
  const signed = hasMinus(table, columns.amount)
  return (
    <>
      <Disclosure variant="inline" title={t('data.statement.columns')} initiallyOpen={!columnsReady(columns)}>
        <div className="form-grid">
          {columnField('date', true)}
          {columnField('amount', true)}
          {columnField('expense')}
          {columns.expense < 0 && columnField('type')}
          {columns.expense < 0 && columns.type >= 0 && (
            <Field label={t('data.statement.typeExpense')}>
              <Select value={columns.typeExpense} onChange={e => patch({ typeExpense: e.target.value })}>
                <option value="">{t('data.statement.choose')}</option>
                {valuesOf(table, columns.type).map(v => <option key={v} value={v}>{v}</option>)}
              </Select>
            </Field>
          )}
          {columns.expense < 0 && columns.type < 0 && columns.amount >= 0 && (
            <Field label={t('data.statement.sign')}>
              <Select value={columns.minus ?? ''} onChange={e => patch({ minus: e.target.value as 'expense' | 'income' })}>
                {columns.minus === null && <option value="">{t('data.statement.choose')}</option>}
                <option value="expense">{t(signed ? 'data.statement.minusExpense' : 'data.statement.allIncome')}</option>
                <option value="income">{t(signed ? 'data.statement.minusIncome' : 'data.statement.allExpense')}</option>
              </Select>
            </Field>
          )}
          {columnField('text')}
          {columnField('category')}
        </div>
      </Disclosure>
      {(ambiguous || decimal) && (
        <Field label={t('data.history.decimalAsk')}>
          <Select value={decimal ?? ''} onChange={e => onDecimal(e.target.value as DecimalMark)}>
            {!decimal && <option value="">{t('data.statement.choose')}</option>}
            <option value=",">{t('data.history.decimalComma')}</option>
            <option value=".">{t('data.history.decimalDot')}</option>
          </Select>
        </Field>
      )}
    </>
  )
}
