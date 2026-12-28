import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Disclosure } from '../../components/ui/Disclosure'
import { ProgressTrack } from '../../components/ui/ProgressTrack'
import { directionOf, type SpendingCategory } from '../../domain/types'
import { fmtPct } from '../../lib/formatters'
import { useMoney } from '../../lib/privacy'
import { choiceOf, loanChoice, NONE, OWN, placedShare, questionsFor, sumOf, type Choice, type Entry, type Group } from '../../lib/statementImport'
import { Select } from '../admin/ui/Select'

/** The categories offered as buttons first, by the locale key of their standard name */
const CHIPS = { expense: ['housing', 'children', 'gifts', 'shopping', 'other'], income: ['salary', 'side_job', 'other_income'] } as const

interface StatementsCategoriesProps {
  groups: Group[]
  entries: Entry[]
  months: ReadonlySet<string>
  categories: SpendingCategory[]
  loans: { name: string; currency: string }[]
  choices: Record<string, Choice>
  /** Questions left without an answer */
  skipped: string[]
  onChoice: (key: string, choice: Choice) => void
  onSkip: (key: string) => void
  onBack: () => void
  onNext: () => void
}

/** Step 2: one question at a time, the largest amount first; what was answered and what was settled without asking can be changed. */
export function StatementsCategories({ groups: all, entries: read, months, categories, loans, choices, skipped, onChoice, onSkip, onBack, onNext }: StatementsCategoriesProps) {
  const { t } = useTranslation()
  const money = useMoney()
  // the figures are those of the months to load: the others only move the balances
  const entries = read.filter(e => months.has(e.month))
  const groups = all.map(g => ({ ...g, entries: g.entries.filter(e => months.has(e.month)) })).filter(g => g.entries.length > 0)
  const question = useRef<HTMLHeadingElement>(null)
  const asked = useRef(false)
  const settled = { ...Object.fromEntries(groups.filter(g => skipped.includes(g.key)).map(g => [g.key, g.initial])), ...choices }
  const open = questionsFor(groups, settled, months)
  const current = open[0]
  useEffect(() => { if (asked.current) question.current?.focus() }, [current?.key])
  const share = fmtPct(placedShare(groups, choices, months) * 100, { digits: 0 })

  const offered = (income: boolean) => categories.filter(c => c.kind !== 'loan_payment' && (directionOf(c.flow) === 'income') === income)
  const chips = (income: boolean) => {
    const own = offered(income)
    const names: string[] = CHIPS[income ? 'income' : 'expense'].map(key => t(`modules.cashflow.spending.defaults.${key}`).toLowerCase())
    const usual = own.filter(c => names.includes(c.name.trim().toLowerCase()))
    return usual.length ? usual : own.slice(0, names.length)
  }
  const nameOf = (g: Group) => g.name || t('data.statements.noText')
  const meta = (g: Group) => `${money(sumOf(g.entries), g.currency)}, ${t('data.statements.operations', { count: g.entries.length })}`
  const answer = (key: string, choice: Choice) => { asked.current = true; onChoice(key, choice) }
  const options = (g: Group) => (
    <>
      {offered(g.income).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      {/* money back from a shop lowers the expense */}
      {g.income && <optgroup label={t('data.statements.refund')}>{offered(false).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup>}
      {!g.income && [...new Set(loans.filter(l => l.currency === g.currency).map(l => l.name))].map(name => <option key={name} value={loanChoice(name)}>{t('data.statements.loan', { name })}</option>)}
    </>
  )
  const row = (g: Group) => (
    <li key={g.key}>
      <span className="statements__payee">{nameOf(g)}<span className="note">{meta(g)}</span></span>
      <Select aria-label={nameOf(g)} value={choiceOf(g, choices)} onChange={e => onChoice(g.key, e.target.value)}>
        <option value={NONE}>{t('data.statement.noCategory')}</option>
        {options(g)}
        <option value={OWN}>{t('data.statement.skip')}</option>
      </Select>
    </li>
  )
  const answered = groups.filter(g => g.key in settled)
  const bySize = (a: Group, b: Group) => sumOf(b.entries) * b.rate - sumOf(a.entries) * a.rate
  const rest = groups.filter(g => !(g.key in settled) && !open.includes(g)).sort(bySize)
  const own = groups.filter(g => choiceOf(g, choices) === OWN && !g.cash).reduce((n, g) => n + g.entries.length, 0)
  const paid = entries.filter(e => e.fixed !== null && e.fixed !== OWN).length

  return (
    <>
      <section className="statements__block">
        <div className="statements__file">
          <h3 className="statements__name" role="status">{t('data.statements.placed', { share })}</h3>
          <span className="note">{open.length ? t('data.statements.questions', { count: open.length }) : t('data.statements.noQuestions')}</span>
        </div>
        <ProgressTrack pct={placedShare(groups, choices, months) * 100} label={t('data.statements.placed', { share })} valueText={share} />
        {!current && <p className="note note--help">{t('data.statements.restText')}</p>}
        {own > 0 && <p className="note note--help">{t('data.statements.ownApart', { count: own })}</p>}
        {paid > 0 && <p className="note note--help">{t('data.statements.loansApart', { count: paid })}</p>}
      </section>
      {current && (
        <section className="statements__block">
          <div>
            <h3 ref={question} tabIndex={-1} className="statements__question">{t(current.cash ? 'data.statements.askCash' : current.income ? 'data.statements.askIncome' : 'data.statements.askExpense', { name: nameOf(current) })}</h3>
            <p className="note">{meta(current)}</p>
          </div>
          <div className="statements__chips">
            {current.cash
              ? <button type="button" className="btn btn--ghost" onClick={() => answer(current.key, String(offered(true).find(c => c.name.trim().toLowerCase() === t('modules.cashflow.spending.defaults.other_income').toLowerCase())?.id ?? NONE))}>{t('data.statements.cashIncome')}</button>
              : chips(current.income).map(c => <button key={c.id} type="button" className="btn btn--ghost" onClick={() => answer(current.key, String(c.id))}>{c.name}</button>)}
            <button type="button" className="btn btn--ghost" onClick={() => answer(current.key, OWN)}>{t(current.cash ? 'data.statements.cashOwn' : 'data.statements.ownAccount')}</button>
          </div>
          {!current.cash && (
            <Select aria-label={t('data.statements.other')} value="" onChange={e => answer(current.key, e.target.value)}>
              <option value="">{t('data.statements.other')}</option>
              {options(current)}
            </Select>
          )}
          <div><button type="button" className="btn btn--quiet btn--flush" onClick={() => { asked.current = true; onSkip(current.key) }}>{t('data.statements.skipQuestion')}</button></div>
        </section>
      )}
      {answered.length > 0 && <section className="statements__block"><h3 className="statements__name">{t('data.statements.answers')}</h3><ul className="statements__list">{answered.map(row)}</ul></section>}
      {rest.length > 0 && <Disclosure variant="inline" title={t('data.statements.settled', { count: rest.length })}><ul className="statements__list">{rest.map(row)}</ul></Disclosure>}
      <div className="form-actions statements__foot">
        <button type="button" className="btn btn--ghost" onClick={onBack}>{t('data.statements.back')}</button>
        <button type="button" className={current ? 'btn btn--ghost' : 'btn btn--primary'} onClick={onNext}>{t(current ? 'data.statements.enough' : 'data.statements.next')}</button>
      </div>
    </>
  )
}
