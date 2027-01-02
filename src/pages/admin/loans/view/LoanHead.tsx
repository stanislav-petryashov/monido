import type { ReactNode } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import type { LoanRow } from '../../../../domain/loans'
import { fmtDayNumeric, fmtPct } from '../../../../lib/formatters'
import { ownerName } from '../../../../lib/ownerName'
import { recordHref } from '../../../../lib/recordLink'
import { RowMenu, type MenuItem } from '../../ui/RowMenu'
import { LOAN_TYPE_OPTIONS } from '../loanForm'

/** Loan type → locale key of its caption */
const LOAN_TYPE_LABEL: Record<string, string> = Object.fromEntries(LOAN_TYPE_OPTIONS)

/** The loan's name: it takes the keyboard when one of the loan's forms closes */
export const LOAN_HEAD = 'loan-head'

interface LoanHeadProps {
  loan: LoanRow
  /** Whether the collateral is a property the records hold: only then a link */
  collateral: boolean
  /** «Early payment»: the screen's one primary, quiet while an editor is open; null — none (a viewer, a repaid or closed loan) */
  early: { quiet: boolean; onClick: () => void } | null
  /** The «···» menu; empty — none (a viewer) */
  menu: MenuItem[]
  /** The lines under the head: the payoff with «Close loan», the reopening, the closing-day correction */
  children?: ReactNode
}

/** The loan's head: the name, the actions, then one line about it: type, owner, rate, issue day, the closing day, the collateral as a link to Real estate. */
export function LoanHead({ loan, collateral, early, menu, children }: LoanHeadProps) {
  const { t } = useTranslation()
  const type = LOAN_TYPE_LABEL[String(loan.type ?? '')]
  const about = [
    type ? t(type) : loan.type, loan.member && ownerName(loan.member), t('data.loans.head.rate', { rate: fmtPct(Number(loan.rate), { digits: 2 }) }),
    loan.issue_date && t('data.loans.head.issued', { date: fmtDayNumeric(String(loan.issue_date)) }),
    loan.status === 'closed' && (loan.closed_date ? t('data.loans.listing.closed', { date: fmtDayNumeric(loan.closed_date) }) : t('data.loans.closedShort')),
    loan.secured_by && !collateral && t('data.loans.head.collateralText', { name: loan.secured_by }),
  ].filter(Boolean).join(', ')
  return (
    <>
      <div className="acc-head">
        <h2 className="panel-title" id={LOAN_HEAD} tabIndex={-1}>{loan.name}</h2>
        {(early || menu.length > 0) && (
          <div className="acc-head__actions">
            {early && <button type="button" className={early.quiet ? 'btn btn--ghost' : 'btn btn--primary'} onClick={early.onClick}>{t('data.loans.ep.addTitle')}</button>}
            {menu.length > 0 && <RowMenu label={loan.name} ariaLabel={t('data.loans.head.menu')} items={menu} />}
          </div>
        )}
      </div>
      <p className="note ln-about">
        {about}
        {loan.secured_by && collateral && <>{', '}<Trans i18nKey="data.loans.head.collateral" components={{ link: <a className="link-accent" href={recordHref('/real-estate', loan.secured_by)}>{loan.secured_by}</a> }} /></>}
      </p>
      {children}
    </>
  )
}
