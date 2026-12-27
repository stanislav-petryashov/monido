import { describe, expect, it } from 'vitest'
import { columnsReady, decodeStatement, guessColumns, readOperations, readStatementTable, type StatementWords } from '../../src/lib/statementFile'

// Fictional statements in the shapes banks export.
const words: StatementWords = {
  amount: 'amount, sum', expense: 'debit, paid out', text: 'description, merchant', category: 'category',
  ownTransfer: 'own account', failed: 'declined, failed',
}
const read = (text: string, currency = 'USD', extra: { loanPayments?: number[]; decimal?: ',' | '.' } = {}) => {
  const table = readStatementTable(text)!
  const columns = guessColumns(table, currency, words)
  return { table, columns, ...readOperations(table, columns, { month: '2031-06', currency, loanPayments: extra.loanPayments ?? [], words, decimal: extra.decimal }) }
}

describe('a statement with the kind in words', () => {
  const text = [
    'operationDate,transactionDate,accountNumber,merchant,amount,currency,status,category,mcc,type,bonusValue',
    '05.06.2031,06.06.2031,40000000000000000001,Corner Grocer,1200.50,RUR,Done,Food,5411,Debit,+12',
    '07.06.2031,07.06.2031,40000000000000000001,Quillmark Ltd,90000,RUR,,Income,,Top-up,',
    '08.06.2031,08.06.2031,40000000000000000001,To own account,5000,RUR,Done,Transfers,,Debit,',
    '09.06.2031,09.06.2031,40000000000000000001,Tram,60,RUR,Declined,Transport,4111,Debit,',
    '31.05.2031,01.06.2031,40000000000000000001,Late May,10,RUR,Done,Food,5411,Debit,',
  ].join('\n')

  it('finds the columns, takes the sign from the kind and reads RUR as RUB', () => {
    const r = read(text, 'RUB')
    expect(r.columns).toMatchObject({ date: 0, amount: 4, expense: -1, type: 9, typeExpense: 'Debit', text: 3, category: 7 })
    expect(r.operations.map(o => [o.text, o.category, o.amount, o.skip])).toEqual([
      ['Corner Grocer', 'Food', -1200.5, null], ['Quillmark Ltd', 'Income', 90000, null],
      ['To own account', 'Transfers', -5000, 'ownTransfer'], ['Tram', 'Transport', -60, 'failed'],
    ])
    expect(r).toMatchObject({ otherMonths: 1, otherCurrency: 0, unread: 0 })
  })
})

it('reads signed amounts under a preamble, with a decimal comma, and leaves the totals row out', () => {
  const r = read([
    'Statement;;;', 'Period: 01.06.2031;;;', 'Date;Description;Amount;Currency',
    '03.06.31;"Rent; June";-1 500,00;USD', '04.06.31;Salary;+4 200,10;USD', '05.06.31;Hotel;-90,00;EUR', 'Total;;2 610,10;',
  ].join('\r\n'))
  expect(r.table.header).toEqual(['Date', 'Description', 'Amount', 'Currency'])
  expect(r.operations.map(o => [o.text, o.amount])).toEqual([['Rent; June', -1500], ['Salary', 4200.1]])
  expect(r.otherCurrency).toBe(1)
})

it('reads money in and money out from two columns', () => {
  const r = read('Date,Description,Paid out,Paid in\n2031-06-03,Shop,20.00,\n2031-06-04,Pay,,300.00')
  expect(r.columns).toMatchObject({ amount: 3, expense: 2 })
  expect(r.operations.map(o => o.amount)).toEqual([-20, 300])
})

it('does not guess what unsigned amounts are, nor an ambiguous decimal mark', () => {
  const table = readStatementTable('Date;Description;Amount\n03.06.2031;Shop;20.50')!
  const columns = guessColumns(table, 'USD', words)
  expect(columns.minus).toBeNull()
  expect(columnsReady(columns)).toBe(false)
  const text = 'Date;Description;Amount\n03.06.2031;Shop;-1,234'
  expect(read(text)).toMatchObject({ decimal: 'ambiguous', operations: [] })
  expect(read(text, 'USD', { decimal: '.' }).operations[0].amount).toBe(-1234)
})

it('marks one operation per loan payment, and counts an amount it cannot read', () => {
  const r = read('Date;Description;Amount\n03.06.2031;Loan;-500.00\n04.06.2031;Same sum;-500.00\n05.06.2031;Broken;-1.2.3', 'USD', { loanPayments: [500] })
  expect(r.operations.map(o => o.skip)).toEqual(['loan', null])
  expect(r.unread).toBe(1)
})

it('reads month-first dates, keeps a row it cannot read, and takes no payment kind for a currency', () => {
  const r = read('Date,Amount,Type,Description\n06/05/2031,-10.00,POS,Grocer\n06/20/2031,-20.00,ATM,Cash\n06/21/2031,unreadable,POS,Grocer')
  expect(r.columns).toMatchObject({ date: 0, amount: 1 })
  expect(r.operations.map(o => o.amount)).toEqual([-10, -20])
  expect(r).toMatchObject({ otherMonths: 0, otherCurrency: 0, unread: 1 })
})

it.each(['06/20/31', '06-20-2031', '20-06-31'])('reads %s as June', date => {
  expect(read(`Date,Amount,Description\n${date},-10.00,Grocer`).operations).toHaveLength(1)
})

it('keeps the currency column when one of its codes is unknown', () => {
  const r = read('Date,Amount,Currency,Description\n2031-06-05,-10.00,USD,Grocer\n2031-06-06,-20.00,CNH,Tea\n2031-06-07,-30.00,EUR,Hotel')
  expect(r.operations).toHaveLength(1)
  expect(r.otherCurrency).toBe(2)
})

it('is null for a file without operations, and falls back to the old encoding', () => {
  expect(readStatementTable('hello\nworld')).toBeNull()
  expect(decodeStatement(new Uint8Array([0xe9]).buffer, 'windows-1252')).toBe('é')
})
