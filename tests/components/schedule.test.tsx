import { fireEvent, screen, within } from '@testing-library/react'
import { renderWithClient as render } from '../helpers/render'
import { Schedule } from '../../src/pages/admin/loans/view/Schedule'
import { EarlyPayments } from '../../src/pages/admin/loans/view/EarlyPayments'

const day = (n: number) => `2031-${String(n).padStart(2, '0')}-01`
const row = (n: number, early = 0) => ({
  rowNum: n, date: day(n), openingBalance: 1300 - n * 100, scheduledPayment: 110, principalPart: 100,
  interest: 10, earlyPayment: early, earlyPrincipal: early, closingBalance: 1200 - n * 100,
})
const schedule = [row(1), row(2, 500), row(3), row(4), row(5), row(6), row(7), row(8), row(9), row(10)]
const dates = (container: HTMLElement) => [...container.querySelectorAll('time')].map(r => r.textContent)
const openAll = () => fireEvent.click(screen.getByRole('button', { name: 'Full schedule' }))

describe('Schedule', () => {
  it('lists the next payment and the three after it, each with its interest and what is left', () => {
    const { container } = render(<Schedule schedule={schedule} currentIdx={4} currency="USD" />)
    expect(dates(container)).toEqual(['05/01/2031', '06/01/2031', '07/01/2031', '08/01/2031'])
    expect(screen.getByRole('region', { name: 'Next payments' })).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader').map(h => h.textContent)).toEqual(['Date', 'Payment', 'Interest', 'Left'])
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('05/01/2031$110$10$700')
  })

  it('marks the current row for sight and for a screen reader, without a warning colour', () => {
    const { container } = render(<Schedule schedule={schedule} currentIdx={2} currency="USD" />)
    openAll()
    const current = container.querySelector('tr.is-current') as HTMLElement
    expect(within(current).getByText('03/01/2031')).toBeInTheDocument()
    expect(current).toHaveAttribute('aria-current', 'true')
    expect(container.innerHTML).not.toMatch(/warning/)
  })

  it('“Full schedule” shows every row, and the current one stays marked', () => {
    const { container } = render(<Schedule schedule={schedule} currentIdx={4} currency="USD" />)
    fireEvent.click(screen.getByRole('button', { name: 'Full schedule' }))
    expect(container.querySelectorAll('tbody tr')).toHaveLength(10)
    expect(container.querySelector('tr.is-current')).toHaveTextContent('05/01/2031')
    fireEvent.click(screen.getByRole('button', { name: 'Coming payments only' }))
    expect(dates(container)).toHaveLength(4)
  })

  it('a paid-off loan shows its last rows, ending at the payoff row, none dimmed', () => {
    const { container } = render(<Schedule schedule={schedule} currentIdx={-1} currency="USD" />)
    expect(dates(container).at(-1)).toBe('10/01/2031')
    expect(screen.getByRole('region', { name: 'Last payments' })).toBeInTheDocument()
    openAll()
    expect(container.querySelectorAll('tr.is-past')).toHaveLength(0)
  })

  it('dims past rows of an active loan', () => {
    const { container } = render(<Schedule schedule={schedule} currentIdx={2} currency="USD" />)
    openAll()
    expect(container.querySelectorAll('tr.is-past')).toHaveLength(2)
  })

  it('marks an early payment with an icon in its cell, not with a row background', () => {
    const { container } = render(<Schedule schedule={schedule} currentIdx={1} currency="USD" />)
    expect(screen.getAllByRole('row')[1]).toHaveTextContent('plus an early payment of $500')
    openAll()
    const rows = container.querySelectorAll('tbody tr')
    expect(rows[1].querySelector('svg')).not.toBeNull()
    expect(rows[0].querySelector('svg')).toBeNull()
    expect((rows[1] as HTMLElement).getAttribute('style')).toBeNull()
  })

  it('says there is nothing to show for an empty schedule', () => {
    render(<Schedule schedule={[]} currentIdx={-1} currency="USD" />)
    expect(screen.getByText(/^No data for the schedule\. Check the loan amount, rate, term/)).toBeInTheDocument()
  })
})

describe('EarlyPayments', () => {
  const props = { currency: 'USD', adding: null, editing: null, actions: null }
  it('says in one line that there are none, and gives their sum when there are', () => {
    const { unmount } = render(<EarlyPayments payments={[]} total={0} {...props} />)
    expect(screen.getByText('none yet')).toBeInTheDocument()
    expect(screen.queryByRole('list')).toBeNull()
    unmount()
    render(<EarlyPayments total={500} payments={[{ rowid: 1, id: 1, loan_name: 'L', payment_date: '2031-02-10', amount: 500, strategy: 'reduce_term', new_payment: null, principal_credit: null, notes: null }]} {...props} />)
    expect(screen.getByRole('listitem')).toHaveTextContent('02/10/2031shorter term$500')
    expect(screen.getAllByText('$500')).toHaveLength(2)
  })
})
