import { describe, expect, it } from 'vitest'
import type { SpendingCategory } from '../../src/domain/types'
import type { Operation } from '../../src/lib/statementFile'
import {
  balanceAt, closingFrom, firstWholeMonth, groupEntries, lastWholeMonth, linksOf, loanChoice, monthsBetween, NONE, OWN, placedShare, planEntries,
  questionsFor, spanOf, totalsOf, type GroupContext,
} from '../../src/lib/statementImport'

const op = (day: string, amount: number, text: string, category = '', skip: Operation['skip'] = null): Operation => ({ id: 0, date: day, day, text, category, amount, skip })
const category = (id: number, name: string, flow: SpendingCategory['flow'] = 'expense', kind: SpendingCategory['kind'] = 'optional'): SpendingCategory => ({ id, name, flow, kind, oneOff: false })
const categories = [category(1, 'Groceries'), category(2, 'Health'), category(3, 'Salary', 'active'), category(4, 'Gifts'), category(5, 'Loan payments', 'expense', 'loan_payment')]
const context = (over: Partial<GroupContext> = {}): GroupContext =>
  ({ categories, links: {}, loans: [], rates: {}, words: { transfer: 'transfer', cash: 'cash deposit' }, standard: [{ names: 'pharmacy, phone, internet', categoryId: 2 }], ...over })
const card = (operations: Operation[]) => ({ operations, currency: 'USD' })
const months = new Set(['2031-06'])

describe('planEntries', () => {
  it('pairs a transfer between two of the family’s accounts once, within three days', () => {
    const entries = planEntries([
      card([op('2031-06-03', -500, 'To savings'), op('2031-06-20', -500, 'Rent')]),
      card([op('2031-06-04', 500, 'Incoming'), op('2031-06-28', 500, 'Late')]),
    ], [])
    expect(entries.map(e => e.fixed)).toEqual([OWN, null, OWN, null])
  })

  it('does not pair within one account, nor across currencies', () => {
    expect(planEntries([card([op('2031-06-03', -500, 'A'), op('2031-06-03', 500, 'B')]), { operations: [op('2031-06-03', 500, 'C')], currency: 'EUR' }], []).map(e => e.fixed)).toEqual([null, null, null])
  })

  it('takes one operation for each scheduled loan payment of the month and drops declined ones', () => {
    const loan = { month: '2031-06', name: 'Car', currency: 'USD', amount: 300.5 }
    const entries = planEntries([card([op('2031-06-05', -300.5, 'Bank'), op('2031-06-06', -300.5, 'Shop'), op('2031-07-05', -300.5, 'Bank'), op('2031-06-07', -9, 'No', '', 'failed')])], [loan])
    expect(entries.map(e => e.fixed)).toEqual([loanChoice('Car'), null, null])
  })
})

describe('groupEntries', () => {
  const groupsOf = (operations: Operation[], over: Partial<GroupContext> = {}) => groupEntries(planEntries([card(operations)], []), context(over))

  it('knows a category by its name or a bank’s name for it, commas included; asks about payees', () => {
    const groups = groupsOf([op('2031-06-01', -10, 'Corner Shop', 'groceries'), op('2031-06-01', -5, 'Pill Box', 'Phone, internet'), op('2031-06-02', -70, 'Robin Q.', 'Transfers'), op('2031-06-02', -20, 'Kiosk')])
    expect(groups.map(g => [g.name, g.initial, g.known])).toEqual([['groceries', '1', true], ['Phone, internet', '2', true], ['Robin Q.', NONE, false], ['Kiosk', NONE, false]])
  })

  it('an earlier answer wins; one about a deleted category or loan is asked again', () => {
    const paid = [op('2031-06-02', -70, 'Robin  Q.', 'Transfers')]
    const key = groupsOf(paid)[0].key
    expect(groupsOf(paid, { links: { [key]: 4 } })[0]).toMatchObject({ initial: '4', known: true })
    expect(groupsOf(paid, { links: { [key]: 99 } })[0].known).toBe(false)
    expect(groupsOf(paid, { links: { [key]: loanChoice('Gone') } })[0].known).toBe(false)
    // a loan in another currency cannot take these payments
    const loan = { month: '2031-06', name: 'Car', amount: 1 }
    expect(groupsOf(paid, { links: { [key]: loanChoice('Car') }, loans: [{ ...loan, currency: 'EUR' }] })[0].known).toBe(false)
    expect(groupsOf(paid, { links: { [key]: loanChoice('Car') }, loans: [{ ...loan, currency: 'USD' }] })[0].initial).toBe(loanChoice('Car'))
    expect(groupsOf(paid, { links: { [key]: OWN } })[0].initial).toBe(OWN)
  })

  it('an own transfer is settled and can still be called something else; "without a category" is remembered too', () => {
    const entries = planEntries([card([op('2031-06-03', -500, 'Landlord', 'Rent')]), card([op('2031-06-04', 500, 'Employer', 'Salary')])], [])
    const groups = groupEntries(entries, context())
    expect(groups.map(g => [g.name, g.initial, g.known])).toEqual([['Landlord', OWN, true], ['Employer', OWN, true]])
    const choices = { [groups[0].key]: NONE, [groups[1].key]: '3' }
    const { flows } = totalsOf(entries, groups, choices, categories, [{ account: 0, month: '2031-06' }, { account: 1, month: '2031-06' }])
    expect(flows.map(f => [f.active, f.expense])).toEqual([[0, 500], [500, 0]])
    const again = groupEntries(entries, context({ links: linksOf(groups, choices) }))
    expect(again.map(g => g.initial)).toEqual([NONE, '3'])
  })

  it('cash paid in is the family’s own money until said otherwise', () => {
    expect(groupsOf([op('2031-06-02', 70, 'ATM', 'Cash deposit')])[0]).toMatchObject({ cash: true, initial: OWN, known: false })
  })
})

it('asks the largest first and stops once nine tenths of the expenses have a category', () => {
  const groups = groupEntries(planEntries([card([
    op('2031-06-01', -500, 'x', 'Groceries'), op('2031-06-01', -100, 'Small', 'Transfers'), op('2031-06-01', -400, 'Big', 'Transfers'),
    op('2031-05-01', -9000, 'Other month', 'Transfers'), op('2031-06-01', 1000, 'Employer', 'Income'), op('2031-06-01', 10, 'Tiny', 'Other'),
  ])], []), context())
  expect(placedShare(groups, {}, months)).toBe(0.5)
  const questions = questionsFor(groups, {}, months)
  expect(questions.map(q => q.name)).toEqual(['Income', 'Big'])
  const answers = { [questions[0].key]: '3', [questions[1].key]: '4' }
  expect(questionsFor(groups, answers, months)).toEqual([])
  expect(placedShare(groups, answers, months)).toBe(0.9)
  expect(linksOf(groups, answers)).toEqual({ [questions[0].key]: 3, [questions[1].key]: 4 })
})

it('ranks amounts of several currencies by what they are worth', () => {
  const entries = planEntries([{ currency: 'JPY', operations: [op('2031-06-01', -1000, 'Yen', 'Transfers')] }, card([op('2031-06-01', -100, 'Dollar', 'Transfers')])], [])
  expect(questionsFor(groupEntries(entries, context({ rates: { USD: 1, JPY: 0.01 } })), {}, months).map(q => q.name)).toEqual(['Dollar'])
})

it('totals a month: refunds lower their category, loans and transfers stay apart, a quiet month is zero', () => {
  const entries = planEntries([card([
    op('2031-06-01', 1000, 'Employer', 'Salary'), op('2031-06-02', -80, 'Shop', 'Groceries'), op('2031-06-03', 30, 'Shop', 'Groceries'),
    op('2031-06-04', 25, 'Pill Box', 'Pharmacy'), op('2031-06-05', -40, 'Robin Q.', 'Transfers'), op('2031-06-06', -300, 'Bank', 'Transfers'), op('2031-06-07', -5, 'To own', '', 'ownTransfer'),
  ])], [{ month: '2031-06', name: 'Car', currency: 'USD', amount: 300 }])
  const groups = groupEntries(entries, context())
  expect(totalsOf(entries, groups, {}, categories, [{ account: 0, month: '2031-06' }, { account: 0, month: '2031-07' }])).toEqual({
    // the pharmacy gave back more than it took: income without a category
    flows: [
      { account: 0, month: '2031-06', active: 1025, passive: 0, expense: 90, items: [{ categoryId: 3, amount: 1000 }, { categoryId: 1, amount: 50 }] },
      { account: 0, month: '2031-07', active: 0, passive: 0, expense: 0, items: [] },
    ],
    loans: [{ month: '2031-06', name: 'Car', amount: 300 }],
  })
})

describe('balances and months', () => {
  const entries = planEntries([card([op('2031-05-02', 100, 'a'), op('2031-06-10', -30.1, 'b'), op('2031-07-04', -0.2, 'c')])], [])
  it('counts back from the latest balance, and forward from a closed month’s', () => {
    expect(['2031-06', '2031-05', ''].map(m => balanceAt(entries, 0, 69.7, m))).toEqual([69.9, 100, 0])
    expect(closingFrom(entries, 0, { month: '2031-06', value: 69.9 })).toBe(69.7)
    expect(spanOf(entries, 0)).toEqual({ first: '2031-05-02', last: '2031-07-04' })
  })

  it('leaves out a month the files do not hold whole', () => {
    const file = (first: string, opening = 5) => ({ span: { first, last: '2031-09-20' }, opening })
    expect(firstWholeMonth([file('2031-05-02')])).toBe('2031-05')
    expect(firstWholeMonth([file('2031-05-20')])).toBe('2031-06')
    // a quiet account: the other file shows the month from its start
    expect(firstWholeMonth([file('2031-05-01'), file('2031-05-20')])).toBe('2031-05')
    // opened inside the period: the others decide; the only account decides itself
    expect(firstWholeMonth([file('2031-05-01'), file('2031-07-20', 0)])).toBe('2031-05')
    expect(firstWholeMonth([file('2031-07-20', 0)])).toBe('2031-07')
    expect(lastWholeMonth([{ first: '', last: '2031-06-12' }, { first: '', last: '2031-06-28' }])).toBe('2031-06')
    expect(lastWholeMonth([{ first: '', last: '2031-06-27' }])).toBe('2031-05')
    expect(lastWholeMonth([])).toBeNull()
    expect(monthsBetween('2031-11', '2032-01')).toEqual(['2031-11', '2031-12', '2032-01'])
  })
})
