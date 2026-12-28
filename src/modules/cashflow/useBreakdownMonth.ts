import { useQuery } from '@tanstack/react-query'
import type { SpendingRecords } from '../../domain/api'
import { useQuerySearch } from '../../lib/queryAddress'
import { monthCloseQuery } from '../../pages/admin/adminQuery'
import { monthCoverage, shownMonth, type MonthCoverage } from './monthCoverage'

/** The Categories screen's months and the one it shows (`?month=`, else shownMonth): one answer for the block and the line under the title */
export function useBreakdownMonth(data: SpendingRecords | undefined): { coverage: MonthCoverage[]; shown: MonthCoverage | undefined } {
  const wizard = useQuery(monthCloseQuery)
  const asked = new URLSearchParams(useQuerySearch()).get('month')
  const coverage = data ? monthCoverage(data, wizard.data) : []
  return { coverage, shown: shownMonth(coverage, asked) }
}
