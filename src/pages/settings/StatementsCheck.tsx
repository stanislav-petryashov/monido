import { useTranslation } from 'react-i18next'
import { Notice } from '../../components/ui/Notice'
import { round2 } from '../../domain/fx'
import type { HistoryFlow, HistoryProblem } from '../../domain/historyImport'
import { fmtDayYear, fmtMonth } from '../../lib/formatters'
import { useMoney } from '../../lib/privacy'
import { EntryTable } from '../admin/ui/EntryTable'
import { ImportProblems } from './ImportProblems'
import type { LoadedFile } from './statementFiles'

interface StatementsCheckProps {
  files: LoadedFile[]
  /** Each account's balance before its first operation */
  opening: number[]
  balances: { month: string; values: (number | null)[] }[]
  flows: HistoryFlow[]
  loans: { month: string; name: string; amount: number }[]
  /** The server's dry run; null: not answered yet */
  problems: HistoryProblem[] | null
  busy: boolean
  /** The month the statements reach but which is not over; null: none */
  unfinished: string | null
  /** The family has accounts none of the files is of */
  partial: boolean
  uncategorised: boolean
  onBack: () => void
  onLoad: () => void
}

/** Step 3: what will be written, month by month, and the one figure to compare with the bank. */
export function StatementsCheck({ files, opening, balances, flows, loans, problems, busy, unfinished, partial, uncategorised, onBack, onLoad }: StatementsCheckProps) {
  const { t } = useTranslation()
  const money = useMoney()
  // an account that owes today may have owed before; one with money on it cannot have had less than nothing
  const below = files.map((f, i) => (f.closing ?? 0) >= 0 && (opening[i] < 0 || balances.some(b => (b.values[i] ?? 0) < 0)))
  const wrong = below.includes(true)
  const currencies = [...new Set(files.map(f => f.account.currency))]
  const sum = (month: string, amount: (flow: HistoryFlow) => number) => currencies
    .map(currency => [currency, round2(flows.filter(f => f.month === month && files[f.account].account.currency === currency).reduce((s, f) => s + amount(f), 0))] as const)
    .filter(([, v], i) => v !== 0 || (i === 0 && currencies.length === 1)).map(([currency, v]) => money(v, currency)).join(' + ') || '—'
  return (
    <>
      <EntryTable label={t('data.statements.step.check')}>
        <thead><tr>
          <th scope="col">{t('data.history.monthColumn')}</th><th scope="col" className="td-num">{t('data.statements.income')}</th><th scope="col" className="td-num">{t('data.statements.expenses')}</th>
          {files.map(f => <th key={f.file.id} scope="col" className="td-num">{f.account.name}</th>)}
        </tr></thead>
        <tbody>
          {balances.map(b => (
            <tr key={b.month}>
              <td>{fmtMonth(b.month)}</td>
              <td className="td-num">{sum(b.month, f => f.active + f.passive)}</td>
              <td className="td-num">{sum(b.month, f => f.expense)}</td>
              {b.values.map((v, i) => <td key={files[i].file.id} className="td-num">{v === null ? '—' : money(v, files[i].account.currency)}</td>)}
            </tr>
          ))}
        </tbody>
      </EntryTable>
      <p className="note note--help">{t('data.statements.balancesText')}</p>
      {loans.length > 0 && <p className="note note--help">{t('data.statements.loansApart', { count: loans.length })}</p>}
      {uncategorised && <p className="note note--help">{t('data.statements.uncategorised')}</p>}
      <Notice tone={wrong ? 'warning' : 'neutral'} title={t(wrong ? 'data.statements.wrongTitle' : 'data.statements.compareTitle')}>
        <ul className="statement-skipped">
          {files.map((f, i) => f.span && <li key={f.file.id}>{t('data.statements.opening', { account: f.account.name, date: fmtDayYear(f.span.first), amount: money(opening[i], f.account.currency) })}</li>)}
        </ul>
        {t(wrong ? 'data.statements.wrongText' : 'data.statements.compareText')}
      </Notice>
      {partial && <p className="note note--help">{t('data.statements.partial')}</p>}
      {unfinished && <p className="note note--help">{t('data.statements.unfinished', { month: unfinished })}</p>}
      {problems && problems.length > 0 && <ImportProblems problems={problems} />}
      <div className="form-actions statements__foot">
        <button type="button" className="btn btn--ghost" disabled={busy} onClick={onBack}>{t('data.statements.back')}</button>
        <button type="button" className="btn btn--primary" disabled={busy || wrong || problems === null || problems.length > 0} onClick={onLoad}>{t('data.statements.load', { count: balances.length })}</button>
      </div>
    </>
  )
}
