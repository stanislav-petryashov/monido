import { describe, expect, it } from 'vitest'
import { aggregateAvailability as aggregate, validAssessment, type AvailabilityAssessment } from '../../src/domain/availability'
import type { AccountValue } from '../../src/domain/types'
const aggregateAvailability = (month: string | null, accounts: readonly AccountValue[], assessments: readonly AvailabilityAssessment[], complete = true) =>
  aggregate(month, accounts, assessments, complete)
const account: AccountValue = { name: 'Cash', member: '', class: 'bank', currency: 'USD', value: 100, valueBase: 200 }
const assessment: AvailabilityAssessment = { month: '2024-03', name: 'Cash', member: '', currency: 'USD', balance: 100, available: true, reserve: 20, goals: 30, commitments: 10 }
describe('availability', () => {
  it('blocks confirmed totals when an expected account balance is missing', () => {
    expect(aggregateAvailability('2024-03', [account], [assessment], false)).toMatchObject({ available: null, reserve: null, free: null, incomplete: true })
  })
  it('does not claim zero known funds without account evidence', () => {
    expect(aggregateAvailability('2024-03', [], []).free).toBeNull()
    expect(aggregateAvailability(null, [account], [assessment]).free).toBeNull()
  })
  it('partitions each account once and converts at the snapshot valuation', () => {
    expect(aggregateAvailability('2024-03', [account], [assessment])).toMatchObject({ available: 200, reserve: 40, goals: 60, commitments: 20, free: 80, unknown: 0 })
  })
  it('excludes negative balances from spending capacity', () => {
    expect(aggregateAvailability('2024-03', [{ ...account, value: -10 }], [])).toMatchObject({ available: 0, free: 0, unknown: 0 })
  })
  it.each([{ balance: 99 }, { currency: 'EUR' }, { month: '2024-02' }])('blocks stale signatures %o', change => {
    expect(aggregateAvailability('2024-03', [account], [{ ...assessment, ...change }])).toMatchObject({ free: null, stale: 1 })
  })
  it('blocks unknown and missing FX rather than treating them as zero', () => {
    expect(aggregateAvailability('2024-03', [{ ...account, class: 'broker' }], [])).toMatchObject({ free: null, unknown: 1 })
    expect(aggregateAvailability('2024-03', [{ ...account, valueBase: null }], [assessment]).free).toBeNull()
  })
  it('counts a bank account as available without an answer, until something is set aside or it is said to be locked', () => {
    const clean = { ...assessment, month: '2024-02', balance: 70, reserve: 0, goals: 0, commitments: 0 }
    for (const last of [[], [clean], [{ ...clean, month: '2024-03' }]]) {
      const counted = aggregateAvailability('2024-03', [account], last)
      expect(counted).toMatchObject({ free: 200, unknown: 0, stale: 0 })
      expect(counted.accounts[0]).toMatchObject({ assumed: true, status: 'confirmed' })
    }
    expect(aggregateAvailability('2024-03', [account], [{ ...clean, available: false }])).toMatchObject({ free: null, stale: 1 })
    expect(aggregateAvailability('2024-03', [account], [{ ...clean, goals: 5 }])).toMatchObject({ free: null, stale: 1 })
    expect(aggregateAvailability('2024-03', [account], [assessment]).accounts[0].assumed).toBe(false)
    expect(aggregateAvailability('2024-03', [{ ...account, valueBase: null }], []).free).toBeNull()
  })
  it('validates mutually exclusive nonnegative earmarks', () => {
    expect(validAssessment(assessment)).toBe(true)
    for (const change of [{ reserve: 101 }, { goals: -1 }, { commitments: NaN }, { available: false }, { balance: -1 }]) expect(validAssessment({ ...assessment, ...change })).toBe(false)
    expect(validAssessment({ ...assessment, available: false, reserve: 0, goals: 0, commitments: 0 })).toBe(true)
  })
})

it('rounds converted earmarks to currency precision', () => {
  const account = { name: 'A', member: '', class: 'bank' as const, currency: 'EUR', value: 100, valueBase: 33.33 }
  const assessment = { month: '2031-06', name: 'A', member: '', currency: 'EUR', balance: 100, available: true, reserve: 25, goals: 0, commitments: 0 }
  expect(aggregateAvailability('2031-06', [account], [assessment]).reserve).toBe(8.33)
})

import { accountParts, availabilityParts, cardOrder, confirmationProgress, cushionView } from '../../src/domain/availability'
describe('what the page draws', () => {
  const usd: AccountValue = { name: 'Checking', member: 'A', class: 'bank', currency: 'USD', value: 1000, valueBase: 1000 }
  const eur: AccountValue = { name: 'Euro', member: 'B', class: 'bank', currency: 'EUR', value: 100, valueBase: 110 }
  const pension: AccountValue = { name: '401k', member: 'A', class: 'other', currency: 'USD', value: 5000, valueBase: 5000 }
  const debt: AccountValue = { name: 'Overdraft', member: 'A', class: 'bank', currency: 'USD', value: -50, valueBase: -50 }
  const of = (a: AccountValue, over: Partial<AvailabilityAssessment> = {}): AvailabilityAssessment => ({ month: '2024-03', name: a.name, member: a.member, currency: a.currency, balance: a.value, available: true, reserve: 0, goals: 0, commitments: 0, ...over })
  const assessments = [of(usd, { reserve: 300, commitments: 200 }), of(eur, { goals: 50 }), of(pension, { available: false })]
  const accounts = [usd, eur, pension, debt]

  it('splits the money on the accounts into five parts that sum to the total, free as the aggregate says', () => {
    const aggregate = aggregateAvailability('2024-03', accounts, assessments)
    const drawn = availabilityParts(aggregate)!
    expect(drawn.total).toBe(6110)
    expect(drawn.parts.map(p => p.key)).toEqual(['unavailable', 'reserve', 'goals', 'commitments', 'free'])
    expect(drawn.parts.map(p => p.amount)).toEqual([5000, 300, 55, 200, 555])
    expect(drawn.parts.reduce((s, p) => s + p.amount, 0)).toBeCloseTo(drawn.total, 8)
    expect(drawn.parts.at(-1)!.amount).toBe(aggregate.free)
    expect(drawn.parts.reduce((s, p) => s + p.share, 0)).toBeCloseTo(100, 8)
    expect(drawn).toMatchObject({ available: 1110, availableShare: 1110 / 6110 * 100 })
  })
  it('names the accounts holding each part; an unavailable one lands in unavailable; a negative one nowhere', () => {
    const parts = availabilityParts(aggregateAvailability('2024-03', accounts, assessments))!.parts
    const names = Object.fromEntries(parts.map(p => [p.key, p.accounts.map(a => a.name)]))
    expect(names).toEqual({ unavailable: ['401k'], reserve: ['Checking'], goals: ['Euro'], commitments: ['Checking'], free: ['Checking', 'Euro'] })
  })
  it('is null while the totals are blocked', () => {
    expect(availabilityParts(aggregateAvailability('2024-03', accounts, assessments.slice(0, 2)))).toBeNull()
    expect(availabilityParts(aggregateAvailability('2024-03', [{ ...usd, valueBase: null }], [of(usd)]))).toBeNull()
  })
  it('gives an account its own-currency parts, none when unavailable or unassessed', () => {
    expect(accountParts(usd, assessments[0])).toEqual({ reserve: 300, goals: 0, commitments: 200, setAside: 500, free: 500 })
    expect(accountParts(pension, assessments[2])).toBeNull()
    expect(accountParts(usd, undefined)).toBeNull()
  })
  it('counts the month\'s confirmations without the negative accounts; a confirmed account without a rate is confirmed', () => {
    const progress = confirmationProgress(aggregateAvailability('2024-03', [usd, { ...eur, valueBase: null }, pension, debt], [assessments[0], assessments[1]]))
    expect(progress).toMatchObject({ total: 3, confirmed: 2, waiting: [pension] })
  })
  it('orders the card: available at once, then not available, then the rest, keeping the order inside each', () => {
    const extra: AccountValue = { ...pension, name: 'New' }
    const ordered = cardOrder(aggregateAvailability('2024-03', [pension, extra, debt, usd, eur], assessments)).accounts.map(r => r.account.name)
    expect(ordered).toEqual(['Checking', 'Euro', '401k', 'New', 'Overdraft'])
  })
})

describe('cushionView', () => {
  const cash = (value: number, name = 'Cash') => ({ name, member: '', class: 'bank' as const, currency: 'USD', value, valueBase: value })
  const answer = (account: ReturnType<typeof cash>, over: object) => ({ month: '2024-03', name: account.name, member: '', currency: 'USD', balance: account.value, available: true, reserve: 0, goals: 0, commitments: 0, ...over })
  const year = (months: number, expensePerMonth: number) => ({ months, expensePerMonth, incomePerMonth: 0, passivePerMonth: 0, netPerMonth: 0, ratePct: null })
  const view = (accounts: ReturnType<typeof cash>[], answers: ReturnType<typeof answer>[], spending: ReturnType<typeof year>) =>
    cushionView(availabilityParts(aggregateAvailability('2024-03', accounts, answers, true))!, spending)

  it('calls nothing free under three months of expenses, from the first closed month on', () => {
    expect(view([cash(500)], [], year(1, 1000))).toEqual({ perMonth: 1000, goal: 3000, months: 0.5, short: true, split: false, free: false })
    expect(view([cash(3000)], [], year(1, 1000))).toMatchObject({ short: false, split: false, free: true })
  })
  it('counts the cushion set aside, not the money promised to goals and payments', () => {
    expect(view([cash(4000)], [answer(cash(4000), { reserve: 3000 })], year(12, 1000))).toMatchObject({ months: 4, short: false, split: true, free: true })
    expect(view([cash(4000)], [answer(cash(4000), { goals: 1500, commitments: 500 })], year(12, 1000))).toMatchObject({ months: 2, short: true, split: true, free: false })
  })
  it('leaves out an account that is not available at once', () => {
    expect(view([cash(1000), cash(9000, 'Deposit')], [answer(cash(9000, 'Deposit'), { available: false })], year(12, 1000))).toMatchObject({ months: 1, short: true, split: true, free: false })
  })
  it('says nothing in months without known expenses: free is only what the family left after setting some aside', () => {
    for (const spending of [year(0, 0), year(2, 0)]) {
      expect(view([cash(500)], [], spending)).toEqual({ perMonth: null, goal: null, months: null, short: false, split: false, free: false })
      expect(view([cash(500)], [answer(cash(500), { reserve: 100 })], spending)).toMatchObject({ short: false, split: true, free: true })
    }
  })
})

import { countsAtHand, dueForAnswer, moneyAtHand } from '../../src/domain/availability'
describe('moneyAtHand', () => {
  const held = (over: Partial<AccountValue> = {}): AccountValue => {
    const a = { name: 'Card', member: 'A', class: 'bank' as const, currency: 'USD', value: 1000, ...over }
    return { ...a, valueBase: over.valueBase === undefined ? a.value * (a.currency === 'EUR' ? 2 : 1) : over.valueBase }
  }
  const broker = held({ name: 'Broker', class: 'broker', value: 5000 })
  const said = (a: AccountValue, month: string, over: Partial<AvailabilityAssessment> = {}): AvailabilityAssessment =>
    ({ month, name: a.name, member: a.member, currency: a.currency, balance: 1000, available: true, reserve: 0, goals: 0, commitments: 0, ...over })
  const card = held()
  const promised = said(card, '2031-03', { reserve: 200, goals: 100, commitments: 50 })
  const eur = held({ currency: 'EUR', value: 100 })
  const noRate = held({ valueBase: null })

  it.each<[string, AccountValue[], AvailabilityAssessment[], string, number | null]>([
    ['a bank account counts without an answer, a broker one does not', [card, broker], [], '2031-06', 1000],
    ['a broker account counts once its money is said to be available', [broker], [said(broker, '2031-03')], '2031-06', 5000],
    ['a bank account said to be locked does not count', [card], [said(card, '2031-03', { available: false })], '2031-06', 0],
    ['the cushion counts, what is promised does not', [card], [promised], '2031-06', 850],
    ['promises above the balance leave nothing, not a debt', [held({ value: 120 })], [promised], '2031-06', 0],
    ['promises are converted with their account', [eur], [said(eur, '2031-03', { goals: 10 })], '2031-06', 180],
    ['an overdrawn bank account is taken off', [card, held({ name: 'Overdraft', value: -300 })], [], '2031-06', 700],
    ['never below nothing', [held({ value: 100 }), held({ name: 'Overdraft', value: -300 })], [], '2031-06', 0],
    ['an overdrawn bank account without a rate is unknown', [card, held({ name: 'Overdraft', value: -300, valueBase: null })], [], '2031-06', null],
    ['a broker debt is not the fund\'s', [held({ name: 'Broker', class: 'broker', value: -300 })], [], '2031-06', 0],
    ['a counted account without a rate is unknown', [noRate], [], '2031-06', null],
    ['a locked account without a rate does not matter', [noRate], [said(card, '2031-03', { available: false })], '2031-06', 0],
    ['months before the first answer take its "not available"', [card], [said(card, '2031-06', { available: false })], '2031-04', 0],
    ['and not its amounts', [card], [said(card, '2031-06', { commitments: 400 })], '2031-04', 1000],
    ['the same answer given again keeps the amounts of the months between', [card], [promised, { ...promised, month: '2031-09' }], '2031-06', 850],
    ['an answer in another currency is idle, an older one does not come back', [card], [promised, said(card, '2031-05', { currency: 'EUR', available: false })], '2031-06', 1000],
  ])('%s', (_name, accounts, answers, month, expected) => {
    expect(moneyAtHand(accounts, answers, month)?.amount ?? null).toBe(expected)
  })
  it('says how much is set aside for goals, on the accounts that count', () => {
    expect(moneyAtHand([card, eur], [promised], '2031-06')).toEqual({ amount: 1050, goals: 100 })
    expect(moneyAtHand([held({ value: 60 })], [promised], '2031-06')).toEqual({ amount: 0, goals: 10 })
    // a debt the money at hand does not cover takes from the goals' money
    expect(moneyAtHand([held({ value: 100 }), held({ name: 'Overdraft', value: -30 })], [said(card, '2031-03', { goals: 100 })], '2031-06')).toEqual({ amount: 0, goals: 70 })
  })
  it('tells whether an account counts', () => {
    expect(countsAtHand(broker, [])).toBe(false)
    expect(countsAtHand(card, [])).toBe(true)
    expect(countsAtHand(broker, [said(broker, '2031-03')])).toBe(true)
  })
  it('asks again after six months, only about what the family told', () => {
    const locked = said(card, '2031-03', { available: false })
    expect(dueForAnswer(card, [locked], '2031-08')).toBe(false)
    expect(dueForAnswer(card, [locked], '2031-09')).toBe(true)
    expect(dueForAnswer(card, [promised], '2031-10')).toBe(true)
    expect(dueForAnswer(broker, [said(broker, '2031-03')], '2031-10')).toBe(true)
    // nothing was set aside on an available bank account: there is nothing to reconsider
    expect(dueForAnswer(card, [said(card, '2031-03')], '2031-10')).toBe(false)
    expect(dueForAnswer(card, [], '2031-10')).toBe(false)
    // the same answer could not be saved: more is set aside than there is
    expect(dueForAnswer(held({ value: 120 }), [promised], '2031-10')).toBe(false)
    expect(dueForAnswer(held({ value: -5 }), [locked], '2031-10')).toBe(false)
  })
})
