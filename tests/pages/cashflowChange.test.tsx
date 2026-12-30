import { fireEvent, screen, within } from '@testing-library/react'
import { CashFlow } from '../../src/pages/CashFlow'
import { demoFamilyData } from '../helpers/demoFamily'
import { renderWithSnapshot, stubPrivacyOn, stubSnapshotFetch } from '../helpers/render'

const { snapshot, rows, build } = await demoFamilyData()
const untracked = build({ ...rows, trackFlows: false })
const noFlows = build({ ...rows, cashflow: [], loanPayments: [], flowLines: [], categorySpending: [] })

beforeEach(() => { stubSnapshotFetch(); window.history.replaceState({}, '', '/cashflow') })
afterEach(() => window.history.replaceState({}, '', '/'))

const card = () => within(document.getElementById('capital-change')!)
// the link from a closed month opens the block, folded otherwise
const open = (search: string, s = snapshot, hash = '#capital-change') => { window.history.replaceState({}, '', `/cashflow${search}${hash}`); return renderWithSnapshot(<CashFlow />, s) }

// "What changed our net worth" closes Income and expenses: the change by cause, the sentence and the year of what the family added
describe('what changed our net worth', () => {
  it('replaces the two-step block: the sentence, the bridge and the history of September', () => {
    open('')
    expect(screen.queryByRole('region', { name: 'What changed in net worth' })).toBeNull()
    expect(card().getByText(/^[+−]\$[\d,]+$/, { selector: 'summary *' })).toBeInTheDocument()
    expect(document.querySelector('.cc-lead')!.textContent).toMatch(/^In September 2026 net worth (rose|fell|barely changed)/)
    expect(card().getByText('Saved from income')).toBeInTheDocument()
    expect(document.querySelector('.ch')).not.toBeNull()
  })

  it('is folded under its total, the chart under its own label; without income and expenses it is the page and opens itself', () => {
    const { unmount } = open('', snapshot, '')
    expect(document.getElementById('capital-change')).not.toHaveAttribute('open')
    expect(document.querySelector('.cc-lead')).toBeNull()
    unmount()
    open('', untracked, '')
    expect(document.getElementById('capital-change')).toHaveAttribute('open')
    expect(card().getByText('Who added: you or prices').closest('details')).not.toHaveAttribute('open')
  })

  it('a month picked in the history moves the page and the bridge to it, and brings the bridge into view', () => {
    const scroll = vi.fn()
    Element.prototype.scrollIntoView = scroll
    open('')
    fireEvent.click(card().getByRole('button', { name: /^August 2026\. / }))
    expect(scroll).toHaveBeenCalled()
    expect(document.querySelector('.cc-lead')!.textContent).toMatch(/^In August 2026/)
    expect(window.location.search).toContain('m=2026-08')
  })

  it('a quarter sums its months from 30.06.2026', () => {
    open('?p=quarter')
    expect(card().getByText('Net worth on 06/30/2026')).toBeInTheDocument()
  })

  it('with tracking off: the period, the notice and the block in the balances form', () => {
    open('', untracked)
    expect(screen.getByText('Income and expenses tracking is off')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '3 months' })).toBeInTheDocument()
    expect(card().getByText('Change in accounts')).toBeInTheDocument()
    expect(card().queryByText('Saved from income')).toBeNull()
  })

  it('with tracking on but no flows yet (imported balances): the period and the block by balances', () => {
    open('', noFlows)
    expect(screen.getByRole('group', { name: 'Period' })).toBeInTheDocument()
    expect(card().getByText('Change in accounts')).toBeInTheDocument()
  })

  it('privacy masks the bridge, the names stay', () => {
    stubPrivacyOn()
    open('')
    expect([...document.querySelectorAll('.cc-row__value')].every(v => v.textContent!.endsWith('•••'))).toBe(true)
    expect(card().getByText('Saved from income')).toBeInTheDocument()
  })
})
