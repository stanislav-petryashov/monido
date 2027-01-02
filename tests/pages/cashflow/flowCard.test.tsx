import { fireEvent, screen, within } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { categoryUsual, periodFlows } from '../../../src/domain/cashflowPeriod'
import { incomeFlow } from '../../../src/domain/incomeFlow'
import type { CashflowRowBase, FlowExtra } from '../../../src/domain/types'
import { CashFlow } from '../../../src/pages/CashFlow'
import { FlowCard } from '../../../src/pages/cashflow/FlowCard'
import { demoFamilyData } from '../../helpers/demoFamily'
import { renderWithSnapshot, stubPrivacyOn, stubSnapshotFetch } from '../../helpers/render'

const { snapshot } = await demoFamilyData()
const fmt = (v: number) => `$${Math.round(v).toLocaleString('en-US')}`
const NAME = 'Where the money came from and where it went'

beforeEach(() => { stubSnapshotFetch(); window.history.replaceState({}, '', '/cashflow') })
afterEach(() => window.history.replaceState({}, '', '/'))

const page = (search = '') => {
  window.history.replaceState({}, '', `/cashflow${search}`)
  renderWithSnapshot(<CashFlow />, snapshot)
  return within(screen.getByRole('region', { name: NAME }))
}
type Extra = Exclude<FlowExtra, { noRate: true }>
/** The card of a family of one with one month: its income, its expenses (the loan payment with them) and its extra */
function month(income: number, expense: number, extra: Partial<Extra> = {}, props: Partial<ComponentProps<typeof FlowCard>> = {}) {
  const months = ['2026-01'], payments = extra.payments ?? 0
  const row = { month: '2026-01', member: 'Ryan', currency: 'USD', passive: 0, passiveBase: 0 }
  const rows: CashflowRowBase[] = [
    { ...row, bank: 'Lumiora', active: income, activeBase: income, expense: expense - payments, expenseBase: expense - payments },
    { ...row, bank: 'Car', active: 0, activeBase: 0, expense: payments, expenseBase: payments, loan: true },
  ]
  const flows = periodFlows(rows, months)
  const flow = incomeFlow(flows, [], months, [{ month: '2026-01', member: null, payments: 0, principal: 0, invested: 0, mandatory: 0, optional: 0, newLoans: [], ...extra }])
  renderWithSnapshot(<FlowCard flow={flow} flows={flows} usual={null} income={categoryUsual([], months)} months={months} calendarMonths={1} since={null}
    left={null} splitTo={m => `/cashflow/categories?month=${m}`} periodName="January 2026" fmt={fmt} {...props} />, snapshot)
}
const facts = () => Object.fromEntries([...document.querySelectorAll('.fact-list > div')].map(d => [d.querySelector('dt')!.textContent, d.querySelector('dd')!.textContent]))

describe('the picture of the period', () => {
  it('names every source and use with its amount and its share of the income', () => {
    const card = page()
    const picture = card.getByRole('img', { name: /^Came from: Salary \$[\d,]+; .*\. Went to: Saved \$3,584, 25\.4%; Loans \$3,065, 21\.7%; Mandatory \$4,190, 29\.7%; By choice \$2,110, 15%; Expenses without a category \$1,144, 8\.1%\.$/ })
    expect(within(picture as HTMLElement).getByText('Came in $14,093')).toBeInTheDocument()
  })

  it('an overspent month: the difference comes from savings, there are no shares, the summary says it in words', () => {
    const card = page('?m=2026-07')
    expect(card.getByRole('img', { name: /^Came from: Taken from savings \$528; / })).toHaveAccessibleName(expect.not.stringContaining('%'))
    expect(card.getByText(/^Went out \$/)).toBeInTheDocument()
    expect(document.querySelector('.cf-over')).toHaveTextContent('Spent more than came in$528taken from savings')
    expect(document.querySelector('.figure-meter')).toBeNull()
  })

  it('the bands keep the amounts: each side is as high as the middle', () => {
    const card = page()
    const heights = (from: number) => [...card.getByRole('img').querySelectorAll('.cf-flow__end')].filter(r => (Number(r.getAttribute('x')) < 300) === (from === 0)).reduce((n, r) => n + Number(r.getAttribute('height')), 0)
    expect(heights(0)).toBeCloseTo(270, 0)
    expect(heights(1)).toBeCloseTo(270, 0)
  })

  it('privacy masks every amount; the shares stay', () => {
    stubPrivacyOn()
    const card = page()
    const region = screen.getByRole('region', { name: NAME })
    expect(region).not.toHaveTextContent(/\$\d/)
    expect(card.getByRole('img')).toHaveAccessibleName(expect.stringContaining('Saved •••, 25.4%'))
  })
})

describe('the summary', () => {
  it('the savings rate against the usual, the totals, the loan payment in two, the way to split the rest', () => {
    const card = page()
    expect(document.querySelector('.figure-meter')).toHaveTextContent(/^25\.4%of income saved$/)
    expect(card.getByRole('progressbar', { name: 'of income saved' })).toHaveAttribute('aria-valuetext', '25.4%, usually 19.3%')
    expect(facts()).toMatchObject({ 'Came in': '+$127$14,093', 'Went out': '−$819$10,509' })
    expect(Object.keys(facts())).toEqual(expect.arrayContaining(['Paid down debtpart of the loan payments', 'Interest to the bank']))
    // what they are compared with: a tick on the bar, in words for a screen reader and a pointer
    const wentOut = card.getByRole('progressbar', { name: 'Went out' })
    expect(wentOut).toHaveAttribute('aria-valuetext', '$10,509, usually $11,328')
    expect(wentOut.parentElement).toHaveAttribute('title', '$10,509, usually $11,328')
    // both bars on one scale, the larger of the four amounts its end
    expect(parseFloat(wentOut.querySelector('i')!.style.width)).toBeCloseTo(10509 / 14093 * 100, 1)
    expect(parseFloat(wentOut.parentElement!.querySelector<HTMLElement>('.bar-tick')!.style.left)).toBeCloseTo(11328 / 14093 * 100, 1)
    expect(card.queryByText(/usual/i)).toBeNull()
    expect(card.getByRole('link', { name: 'Split expenses, $1,144' })).toHaveAttribute('href', '/cashflow/categories?month=2026-09')
  })

  it('a longer period speaks of its average month, and names the month its button splits', () => {
    const card = page('?p=quarter')
    expect(facts()).toMatchObject({ 'Came in$13,997 a month': '$41,991+$23 a month' })
    expect(card.getByRole('link', { name: 'Split $1,144 of September' })).toBeInTheDocument()
  })

  it.each([
    ['from what was saved', 9000, 500, { 'Investedfrom what was saved': '$500' }],
    ['more than was saved: the rest is from the accounts', 9000, 1500, { 'Invested$500 of it from the accounts': '$1,500' }],
    ['withdrawn', 9000, -600, { 'Withdrawn from investments': '$600' }],
  ])('investments: %s', (_, expense, invested, line) => {
    month(10000, expense, { invested })
    expect(facts()).toMatchObject(line)
  })

  it('only income is left without a category: the button says so; nothing left or a viewer: no button', () => {
    month(1000, 400, {}, { left: { month: '2026-01', expense: 0, income: 200 } })
    expect(screen.getByRole('link', { name: 'Split income, $200' })).toBeInTheDocument()
    document.body.innerHTML = ''
    month(1000, 400, {}, { left: { month: '2026-01', expense: 90, income: 0 }, splitTo: null })
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('an overspent period names the loan opened in it', () => {
    month(5000, 10000, { payments: 1000, principal: 300, newLoans: ['Car loan'] })
    expect(screen.getByText('Loans opened in this period: Car loan.')).toBeInTheDocument()
  })
})

it('income of a one-off category says so at its name', () => {
  const s = snapshot.income.months.findLast(m => m.categories.some(c => c.oneOff && c.amountBase! > 0))!
  const card = page(`?m=${s.month}`)
  expect(card.getByRole('img')).toHaveAccessibleName(expect.stringMatching(/Bonus \$[\d,]+, one-off/))
  expect(card.queryByText(/forecasts/)).toBeNull()
})

describe('instead of a picture', () => {
  it('a month whose categories exceed its amounts is named with the way to fix it; the figures stay', () => {
    month(1000, 400, { linesExceed: true })
    expect(screen.getByRole('link', { name: 'Fix the categories of January 2026' })).toHaveAttribute('href', '/cashflow/categories?month=2026-01')
    expect(screen.queryByRole('img')).toBeNull()
    expect(facts()).toMatchObject({ 'Came in': '$1,000' })
  })

  it('a missing rate: the reason and no summary', () => {
    month(1000, 400, {}, { flow: { problem: 'noRate' }, flows: null })
    expect(screen.getByText('Some amounts have no exchange rate, so the picture is not drawn.')).toBeInTheDocument()
    expect(document.querySelector('.fact-list')).toBeNull()
  })

  it('no income and no expenses', () => {
    month(0, 0)
    expect(screen.getByText('Nothing came in during January 2026.')).toBeInTheDocument()
    expect(screen.queryByRole('img')).toBeNull()
  })
})

describe('one person of the family', () => {
  it('moves every figure of the page to them, keeps them in the address, and hides what is the family’s', () => {
    page()
    fireEvent.click(within(screen.getByRole('group', { name: 'Whose income and expenses' })).getByRole('button', { name: 'Ryan' }))
    expect(window.location.search).toBe('?who=Ryan')
    expect(document.querySelector('.fact-list')).toHaveTextContent('$7,240')
    expect(screen.queryByRole('region', { name: 'By family member' })).toBeNull()
    expect(screen.queryByText('What changed our net worth')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Whole family' }))
    expect(window.location.search).toBe('')
    expect(screen.getByRole('region', { name: 'By family member' })).toBeInTheDocument()
  })

  it('a name the family does not have is the whole family', () => {
    page('?who=Nobody')
    expect(screen.getByRole('button', { name: 'Whole family' })).toHaveAttribute('aria-pressed', 'true')
  })
})
