import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// An amount is hidden by `useMoney` (src/lib/privacy.ts), not by a screen that draws the mask itself. The files below did
// so before the rule; the list only shrinks: move a file to `useMoney` and take it out, never add one.
const ALLOWED = [
  'src/components/charts/AreaChart.tsx',
  'src/components/finance/QuestionPanel.tsx',
  'src/components/finance/availability/AvailabilityHero.tsx',
  'src/components/finance/availability/FlowBar.tsx',
  'src/lib/DashboardContext.tsx',
  'src/lib/metricText.ts',
  'src/lib/pageHelpers.ts',
  'src/modules/advisor/ProposalCard.tsx',
  'src/modules/cashflow/BreakdownBlock.tsx',
  'src/modules/cashflow/spendingWrites.ts',
  'src/modules/goals/GoalsScreen.tsx',
  'src/modules/loans/LoansSubtitleBody.tsx',
  'src/modules/real-estate/RealEstateSubtitle.tsx',
  'src/modules/real-estate/view/EquityWaterfall.tsx',
  'src/modules/real-estate/view/ValuationsTable.tsx',
  'src/modules/real-estate/view/ValueStepChart.tsx',
  'src/pages/admin/CatchUpGrid.tsx',
  'src/pages/admin/LoansView.tsx',
  'src/pages/admin/MonthCloseView.tsx',
  'src/pages/admin/accounts/AccountsSubtitle.tsx',
  'src/pages/admin/accounts/BalanceCard.tsx',
  'src/pages/admin/accounts/FlowsChart.tsx',
  'src/pages/admin/accounts/MonthTable.tsx',
  'src/pages/admin/journal.ts',
  'src/pages/admin/loans/LoanFields.tsx',
  'src/pages/admin/loans/view/BalanceChart.tsx',
  'src/pages/admin/loans/view/EarlyPaymentEditor.tsx',
  'src/pages/admin/loans/view/LoanList.tsx',
  'src/pages/assets/HoldingsList.tsx',
  'src/pages/goals/AccumulationChart.tsx',
  'src/pages/goals/SharesCard.tsx',
  'src/pages/overview/OverviewAccounts.tsx',
  'src/pages/settings/HistoryImport.tsx',
]

const sources = (readdirSync('src', { recursive: true }) as string[]).map(f => `src/${f}`).filter(f => /\.tsx?$/.test(f))

describe('the privacy mask', () => {
  it('is drawn only by the money helper and the files that drew it before the rule', () => {
    const users = sources.filter(f => f !== 'src/lib/privacy.ts' && readFileSync(f, 'utf8').includes('PRIVACY_MASK')).sort()
    expect(users).toEqual(ALLOWED)
  })
})
