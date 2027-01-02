import { Suspense } from 'react'
import { Freshness } from '../../components/layout/Freshness'
import { lazyWithChunks } from '../../i18n/lazyWithChunks'

const Split = lazyWithChunks(() => import('../../pages/cashflow/TitleParts').then(m => ({ default: m.SplitAction })), 'analysis')
const Lead = lazyWithChunks(() => import('./CategoriesLead').then(m => ({ default: m.CategoriesLead })), 'analysis', 'records')

/** On Close month after closing (`ClosedMonthTodo`): "Split <amount> <month>" while the last closed month has unsplit amounts; `justClosed`: the month closed a moment ago, whose card has its own blue button */
export function CashflowPrimary({ justClosed }: { justClosed?: string }) {
  return <Suspense fallback={null}><Split justClosed={justClosed} /></Suspense>
}

/** The categories screen's subtitle (`RouteDef.subtitle` of /cashflow/categories): what to do there and what is left to split */
export function CategoriesSubtitle() {
  return <Suspense fallback={<Freshness />}><Lead /></Suspense>
}
