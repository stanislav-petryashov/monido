import { useTranslation } from 'react-i18next'
import type { HistoryProblem } from '../../domain/historyImport'
import { fmtMonth } from '../../lib/formatters'

/** Why the server would not import the months, in words */
export function ImportProblems({ problems }: { problems: HistoryProblem[] }) {
  const { t } = useTranslation()
  const params = (p: HistoryProblem) => Object.fromEntries(Object.entries(p.params ?? {}).map(([k, v]) => [k, k === 'month' && typeof v === 'string' && /^\d{4}-\d{2}$/.test(v) ? fmtMonth(v) : v]))
  return (
    <ul className="history-import__problems" role="alert">
      {problems.slice(0, 10).map((p, i) => <li key={i}>{t(`data.history.problem.${p.code}`, params(p))}</li>)}
      {problems.length > 10 && <li>{t('data.history.more', { count: problems.length - 10 })}</li>}
    </ul>
  )
}
