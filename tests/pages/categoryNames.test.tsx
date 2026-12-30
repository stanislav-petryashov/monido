// The reserved category of loan payments is stored under a key, `loan_payments`: no page may show it, in any language
import { fireEvent } from '@testing-library/react'
import { t } from '../../src/i18n/client'
import { LANGUAGES } from '../../src/i18n/languages'
import { CashFlow } from '../../src/pages/CashFlow'
import { CashflowFinding } from '../../src/pages/cashflow/TitleParts'
import { HouseholdReview } from '../../src/pages/overview/HouseholdReview'
import { demoFamilyData } from '../helpers/demoFamily'
import { withLanguage } from '../helpers/i18n'
import { renderWithSnapshot, stubSnapshotFetch } from '../helpers/render'

vi.mock('../../src/components/charts/echarts', () => import('../helpers/echartsStub'))
vi.mock('echarts-for-react/lib/core', () => import('../helpers/echartsStub'))

const { rows, build } = await demoFamilyData()
const SEP = '2026-09'
const reserved = rows.spendingCategories.find(c => c.kind === 'loan_payment')!
const dearer = rows.loanPayments.map(p => (p.date.startsWith(SEP) ? { ...p, amount: p.amount * 10 } : p))
// September's payments grew the most of all categories, or are the first ones and have no usual month
const CASES = { grew: build({ ...rows, loanPayments: dearer }), first: build({ ...rows, loanPayments: dearer.filter(p => p.date.startsWith(SEP)) }) }

beforeEach(() => { stubSnapshotFetch(); window.history.replaceState({}, '', '/cashflow') })
afterEach(() => { window.history.replaceState({}, '', '/') })

describe.each(LANGUAGES)('loan payments in %s', lang => {
  it.each(Object.entries(CASES))('are called by their translated name everywhere (%s)', async (_, snapshot) => {
    await withLanguage(lang, () => {
      const finding = renderWithSnapshot(<CashflowFinding />, snapshot)
      expect(finding.container.textContent).toContain(t('modules.cashflow.spending.loanPayments'))
      const page = renderWithSnapshot(<CashFlow />, snapshot)
      // the category's own panel too
      fireEvent.click(page.container.querySelector(`#cf-cat-${reserved.id}`)!)
      const review = renderWithSnapshot(<HouseholdReview snapshot={snapshot} />, snapshot)
      // innerHTML: the hints and the names for screen readers are attributes
      for (const { container } of [finding, page, review]) expect(container.innerHTML).not.toContain(reserved.name)
    })
  })
})
