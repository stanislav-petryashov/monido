// The Accounts detail's figures: the KPI strip, the usual range and the findings (Task 3 of the accounts screen).
import { screen, within } from '@testing-library/react'
import { accountStats } from '../../../src/domain/accountStats'
import { AccountKpis } from '../../../src/pages/admin/accounts/AccountKpis'
import { AccountFindings, UsualRange } from '../../../src/pages/admin/accounts/UsualRange'
import { renderWithClient, stubPrivacyOn } from '../../helpers/render'

/** Thirteen month ends up to May 2031: a year ago 9 600, the minimum 8 180 in December, 8 800 in April, then 10 520 */
const balances = [9600, 9500, 9450, 9300, 9200, 9000, 9450, 8180, 9310, 9240, 9160, 8800, 10520]
  .map((value, i) => ({ month: `20${i < 8 ? '30' : '31'}-${String(((i + 4) % 12) + 1).padStart(2, '0')}`, value }))
const stats = accountStats(balances, [], '2031-05')
const USD = { valueBase: 10520, currency: 'USD', date: '2031-05-31' }

const cell = (label: string) => {
  const term = screen.getByText(label)
  return [...term.parentElement!.querySelectorAll('dd')].map(d => d.textContent)
}

describe('AccountKpis', () => {
  it('shows the balance, the month and the year change with %', () => {
    renderWithClient(<AccountKpis flow={null} stats={stats} month="2031-05" currency="USD" base={USD} />)
    expect(within(screen.getByLabelText('The account in figures')).getAllByRole('term').map(t => t.textContent))
      .toEqual(['Balance, May 2031', 'Over the month', 'Over the year'])
    expect(cell('Balance, May 2031')).toEqual(['$10,520'])
    expect(cell('Over the month')).toEqual(['+$1,720', '+19.5% since the end of April 2031'])
    expect(cell('Over the year')).toEqual(['+$920', '+9.6% since the end of May 2030'])
    expect(screen.getByText('+$1,720')).not.toHaveClass('asset-up')
  })

  it('a foreign account adds its value in the snapshot currency at the snapshot\'s rate and date', () => {
    renderWithClient(<AccountKpis flow={null} stats={stats} month="2031-05" currency="EUR" base={{ ...USD, valueBase: 12121 }} />)
    expect(cell('Balance, May 2031')).toEqual(['€10,520', '≈ $12,121 at the rate of May 31, 2031'])
    expect(cell('Over the month')[0]).toBe('+€1,720')
  })

  const terms = () => screen.getAllByRole('term').map(t => t.textContent)
  it('leaves out a change it cannot know; until a year is there gives what came in and went out in the month', () => {
    const first = accountStats(balances.slice(-1), [], '2031-05')
    const { unmount } = renderWithClient(<AccountKpis flow={{ income: 300, expense: 120 }} stats={first} month="2031-05" currency="USD" base={{ ...USD, valueBase: null }} />)
    expect(terms()).toEqual(['Balance, May 2031', 'Came in, May', 'Went out, May'])
    expect(cell('Came in, May')).toEqual(['$300'])
    expect(cell('Went out, May')).toEqual(['$120'])
    unmount()
    renderWithClient(<AccountKpis flow={null} stats={first} month="2031-05" currency="USD" base={USD} />)
    expect(terms()).toEqual(['Balance, May 2031'])
  })
  it('a year of history keeps its two changes, without the month\'s flow', () => {
    renderWithClient(<AccountKpis flow={{ income: 300, expense: 120 }} stats={stats} month="2031-05" currency="USD" base={USD} />)
    expect(terms()).toEqual(['Balance, May 2031', 'Over the month', 'Over the year'])
  })

  it('masks every amount in privacy mode, the percentages stay', () => {
    stubPrivacyOn()
    const { container } = renderWithClient(<AccountKpis flow={null} stats={stats} month="2031-05" currency="EUR" base={{ ...USD, valueBase: 12121 }} />, { dashboard: true })
    expect(container.textContent).not.toMatch(/\d,\d{3}/)
    expect(cell('Balance, May 2031')).toEqual(['•••', '≈ ••• at the rate of May 31, 2031'])
    expect(cell('Over the month')).toEqual(['•••', '+19.5% since the end of April 2031'])
  })
})

describe('UsualRange', () => {
  const range = stats.range!

  it('says the lowest and the highest balance in a line, masked in privacy mode', () => {
    const { container, unmount } = renderWithClient(<UsualRange range={range} currency="USD" />)
    expect(container).toHaveTextContent('Over 12 months: from $8,180 to $10,520')
    unmount()
    stubPrivacyOn()
    expect(renderWithClient(<UsualRange range={range} currency="USD" />, { dashboard: true }).container).toHaveTextContent('Over 12 months: from ••• to •••')
  })
})

describe('AccountFindings', () => {
  it('writes each finding the domain returns from its key, the month as «in <month> <year>», the amounts in the currency', () => {
    renderWithClient(<AccountFindings currency="EUR" findings={[
      { key: 'pages.accounts.finding.grew', params: { count: 2, of: 12 } },
      { key: 'pages.accounts.finding.expensePeak', params: { month: '2031-03', amount: 900, average: 381.67 } },
      { key: 'pages.accounts.finding.belowAverage', params: { amount: 450 } },
    ]} />)
    expect(screen.getAllByRole('listitem').map(li => li.textContent)).toEqual([
      'The balance grew in 2 of 12 months.',
      'Expenses above usual in March 2031: €900 against an average of €382.',
      'The balance is €450 below its yearly average.',
    ])
    expect(screen.getByText('2 of 12').tagName).toBe('B')
  })

  it('draws nothing when the domain found nothing, and masks the amounts in privacy mode', () => {
    const { container, unmount } = renderWithClient(<AccountFindings currency="EUR" findings={[]} />)
    expect(container).toBeEmptyDOMElement()
    unmount()
    stubPrivacyOn()
    renderWithClient(<AccountFindings currency="EUR" findings={[{ key: 'pages.accounts.finding.belowAverage', params: { amount: 450 } }]} />, { dashboard: true })
    expect(screen.getByRole('listitem')).toHaveTextContent('The balance is ••• below its yearly average.')
  })
})
