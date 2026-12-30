import { describe, expect, it } from 'vitest'
import { aggregateAvailability as aggregate, validAssessment, type AvailabilityAssessment } from '../../src/domain/availability'
import { emergencyMonths } from '../../src/domain/cashflow'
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
    expect(aggregateAvailability('2024-03', [account], [assessment])).toMatchObject({ available: 200, reserve: 40, goals: 60, commitments: 20, free: 80 })
  })
  it('takes a bank overdraft off the free money, another debt is not counted', () => {
    const debt = (over: Partial<AccountValue>) => ({ ...account, name: 'Debt', value: -20, valueBase: -40, ...over })
    expect(aggregateAvailability('2024-03', [account, debt({})], [assessment])).toMatchObject({ available: 160, reserve: 40, goals: 60, commitments: 20, free: 40, overdrawn: 40 })
    expect(aggregateAvailability('2024-03', [account, debt({ class: 'broker' })], [assessment])).toMatchObject({ available: 200, free: 80, overdrawn: 0 })
    expect(aggregateAvailability('2024-03', [account, debt({ valueBase: -900 })], [assessment])).toMatchObject({ available: 0, reserve: 0, goals: 0, commitments: 0, free: 0, overdrawn: 900 })
    // more than the free money: the cushion pays the rest, as in the fund's months
    expect(aggregateAvailability('2024-03', [account, debt({ valueBase: -100 })], [assessment])).toMatchObject({ available: 100, reserve: 20, goals: 60, commitments: 20, free: 0, overdrawn: 100 })
    expect(aggregateAvailability('2024-03', [account, debt({ valueBase: null })], [assessment]).free).toBeNull()
  })
  it('keeps an answer whatever the month and the balance since, and says from when to ask again', () => {
    const counted = aggregateAvailability('2024-06', [{ ...account, value: 200, valueBase: 400 }], [assessment])
    expect(counted).toMatchObject({ available: 400, reserve: 40, goals: 60, commitments: 20, free: 280 })
    expect(counted.accounts[0]).toMatchObject({ status: 'confirmed', askAgain: '2024-09', due: false })
    expect(aggregateAvailability('2024-08', [account], [assessment]).accounts[0].due).toBe(false)
    expect(aggregateAvailability('2024-09', [account], [assessment]).accounts[0]).toMatchObject({ status: 'confirmed', due: true })
  })
  it('waits when more is set aside than there is, and does not offer the same answer again', () => {
    const short = aggregateAvailability('2024-10', [{ ...account, value: 50, valueBase: 100 }], [assessment])
    expect(short.free).toBeNull()
    expect(short.accounts[0]).toMatchObject({ status: 'invalid', due: false })
  })
  it('an answer in another currency is not used', () => {
    expect(aggregateAvailability('2024-03', [account], [{ ...assessment, currency: 'EUR' }])).toMatchObject({ free: 200, reserve: 0 })
  })
  it('of a later month (this one was reopened) takes "available or not" and no amounts', () => {
    expect(aggregateAvailability('2024-02', [account], [assessment])).toMatchObject({ free: 200, reserve: 0 })
    expect(aggregateAvailability('2024-02', [account], [{ ...assessment, available: false, reserve: 0, goals: 0, commitments: 0 }])).toMatchObject({ available: 0 })
  })
  it('blocks unknown and missing FX rather than treating them as zero', () => {
    expect(aggregateAvailability('2024-03', [{ ...account, class: 'broker' }], [])).toMatchObject({ free: null })
    expect(aggregateAvailability('2024-03', [{ ...account, class: 'broker' }], []).accounts[0].status).toBe('unknown')
    expect(aggregateAvailability('2024-03', [{ ...account, valueBase: null }], [assessment]).free).toBeNull()
  })
  it('counts a bank account as available without an answer, and never asks again about one with nothing set aside', () => {
    const clean = { ...assessment, month: '2023-01', reserve: 0, goals: 0, commitments: 0 }
    for (const answers of [[], [clean]]) {
      const counted = aggregateAvailability('2024-03', [account], answers)
      expect(counted.free).toBe(200)
      expect(counted.accounts[0]).toMatchObject({ status: 'confirmed', askAgain: null, due: false })
    }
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
    expect(drawn.total).toBe(6060)
    expect(drawn.parts.map(p => p.key)).toEqual(['unavailable', 'reserve', 'goals', 'commitments', 'free'])
    expect(drawn.parts.map(p => p.amount)).toEqual([5000, 300, 55, 200, 505])
    expect(drawn.parts.reduce((s, p) => s + p.amount, 0)).toBeCloseTo(drawn.total, 8)
    expect(drawn.parts.at(-1)!.amount).toBe(aggregate.free)
    expect(drawn.parts.reduce((s, p) => s + p.share, 0)).toBeCloseTo(100, 8)
    expect(drawn).toMatchObject({ available: 1060, availableShare: 1060 / 6060 * 100 })
  })
  it('names the accounts holding each part; an unavailable one lands in unavailable; a negative one nowhere', () => {
    const parts = availabilityParts(aggregateAvailability('2024-03', accounts, assessments))!.parts
    const names = Object.fromEntries(parts.map(p => [p.key, p.accounts.map(a => a.name)]))
    expect(names).toEqual({ unavailable: ['401k'], reserve: ['Checking'], goals: ['Euro'], commitments: ['Checking'], free: ['Checking', 'Euro'] })
  })
  it('is null while the totals are blocked', () => {
    expect(availabilityParts(aggregateAvailability('2024-03', [...accounts, { ...pension, name: 'New' }], assessments))).toBeNull()
    expect(availabilityParts(aggregateAvailability('2024-03', [{ ...usd, valueBase: null }], [of(usd)]))).toBeNull()
  })
  it('gives an account its own-currency parts, none when unavailable or unassessed', () => {
    expect(accountParts(usd, assessments[0])).toEqual({ reserve: 300, goals: 0, commitments: 200, setAside: 500, free: 500 })
    expect(accountParts(pension, assessments[2])).toBeNull()
    expect(accountParts(usd, undefined)).toBeNull()
  })
  it('counts the month\'s confirmations without the negative accounts; one without a rate is not counted, and does not wait for an answer', () => {
    const progress = confirmationProgress(aggregateAvailability('2024-03', [usd, { ...eur, valueBase: null }, pension, debt], [assessments[0], assessments[1]]))
    expect(progress).toMatchObject({ total: 3, confirmed: 1, waiting: [pension] })
  })
  it('sums the accounts already counted while others wait; not while a debt or the balances are unknown', () => {
    const counted = (list: AccountValue[], complete = true) => aggregateAvailability('2024-03', list, assessments, complete).counted
    expect(counted([usd, eur, debt, { ...pension, name: 'New' }])).toBe(1060)
    expect(counted([usd, { ...eur, valueBase: null }, debt])).toBe(950)
    expect(counted([usd, { ...debt, valueBase: null }])).toBeNull()
    expect(counted([usd], false)).toBeNull()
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
  // the snapshot's own figures, as the page passes them
  const view = (accounts: ReturnType<typeof cash>[], answers: ReturnType<typeof answer>[], spending: ReturnType<typeof year>) => {
    const { amount } = moneyAtHand(accounts, answers, '2024-03')!
    return cushionView(availabilityParts(aggregateAvailability('2024-03', accounts, answers, true))!, spending, { amount, months: emergencyMonths(amount, spending.expensePerMonth) })
  }

  it('calls nothing free under three months of expenses, from the first closed month on', () => {
    expect(view([cash(500)], [], year(1, 1000))).toEqual({ perMonth: 1000, goal: 3000, atHand: 500, months: 0.5, short: true, split: false, free: false })
    expect(view([cash(3000)], [], year(1, 1000))).toMatchObject({ short: false, split: false, free: true })
  })
  it('counts the cushion set aside, not the money promised to goals and payments', () => {
    expect(view([cash(4000)], [answer(cash(4000), { reserve: 3000 })], year(12, 1000))).toMatchObject({ months: 4, short: false, split: true, free: true })
    expect(view([cash(4000)], [answer(cash(4000), { goals: 1500, commitments: 500 })], year(12, 1000))).toMatchObject({ months: 2, short: true, split: true, free: false })
  })
  it('judges by the snapshot\'s money at hand, not by the page\'s own sums', () => {
    const drawn = availabilityParts(aggregateAvailability('2024-03', [cash(9000)], []))!
    expect(cushionView(drawn, year(12, 1000), { amount: 2000, months: 2 })).toMatchObject({ atHand: 2000, short: true, free: false })
  })
  it('free and the months agree with an overdrawn card', () => {
    const accounts = [cash(10000), cash(-4000, 'Card')]
    expect(view(accounts, [], year(12, 1000))).toMatchObject({ months: 6, short: false, free: true })
    expect(aggregateAvailability('2024-03', accounts, []).free).toBe(6000)
  })
  it('leaves out an account that is not available at once', () => {
    expect(view([cash(1000), cash(9000, 'Deposit')], [answer(cash(9000, 'Deposit'), { available: false })], year(12, 1000))).toMatchObject({ months: 1, short: true, split: true, free: false })
  })
  it('says nothing in months without known expenses: free is only what the family left after setting some aside', () => {
    for (const spending of [year(0, 0), year(2, 0)]) {
      expect(view([cash(500)], [], spending)).toEqual({ perMonth: null, goal: null, atHand: expect.any(Number), months: null, short: false, split: false, free: false })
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
    ['an overdrawn bank account is a debt even when its money is said to be locked', [card, held({ name: 'Overdraft', value: -300 })], [said(held({ name: 'Overdraft' }), '2031-03', { available: false })], '2031-06', 700],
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
