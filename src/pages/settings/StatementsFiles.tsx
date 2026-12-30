import { ownerName } from '../../lib/ownerName'
import { useRef, useState, type ChangeEvent } from 'react'
import { Trans, useTranslation } from 'react-i18next'
import { Link } from '../../components/ui/Link'
import { Notice } from '../../components/ui/Notice'
import { ACCOUNT_CLASSES, accountKey } from '../../domain/accounts'
import { useFamilyCurrency } from '../../lib/familySettings'
import { classLabel, fmtDayYear, fmtMonth, fmtMonthRange } from '../../lib/formatters'
import { useMoney } from '../../lib/privacy'
import { columnsReady, guessColumns, readStatementTable } from '../../lib/statementFile'
import { StatementFormat } from '../admin/StatementFormat'
import { statementText, useStatementWords } from '../admin/statementWords'
import { AmountInput } from '../admin/ui/AmountInput'
import { Field } from '../admin/ui/Field'
import { Select } from '../admin/ui/Select'
import type { AccountFile, LoadedFile } from './statementFiles'

interface StatementsFilesProps {
  files: LoadedFile[]
  members: string[]
  recorded: { name: string; member: string }[]
  /** The months the files give */
  months: string[]
  endsAt: string | null
  hasLoans: boolean
  onFiles: (change: (files: AccountFile[]) => AccountFile[]) => void
  onBack: () => void
  onNext: () => void
}

/** Step 1: a file per account, whose account it is, and its latest balance unless a closed month already has one. */
export function StatementsFiles({ files, members, recorded, months, endsAt, hasLoans, onFiles, onBack, onNext }: StatementsFilesProps) {
  const { t } = useTranslation()
  const words = useStatementWords()
  const familyCurrency = useFamilyCurrency()
  /** Choices of files still being read: the step waits for them */
  const [reading, setReading] = useState(0)
  const nextId = useRef(files.reduce((max, f) => Math.max(max, f.file.id), 0) + 1)

  async function pick(e: ChangeEvent<HTMLInputElement>) {
    const picked = [...e.target.files ?? []]
    e.target.value = ''
    setReading(n => n + 1)
    const added = await Promise.all(picked.map(async (file): Promise<AccountFile> => {
      const table = readStatementTable(await statementText(file))
      return {
        id: nextId.current++, fileName: file.name, table, columns: table && guessColumns(table, familyCurrency, words), decimal: undefined,
        account: -1, name: '', member: members.length === 1 ? members[0] : '', class: 'bank', closing: '',
      }
    }))
    setReading(n => n - 1)
    // a file with nothing but income does not say what its amounts are; another one of the same bank does
    onFiles(all => [...all, ...added.map(f => {
      const like = f.columns && !columnsReady(f.columns) && [...all, ...added].find(x => x.columns && columnsReady(x.columns) && x.table?.header.join('|') === f.table?.header.join('|'))
      return like ? { ...f, columns: like.columns } : f
    })])
  }
  const keys = files.map(f => accountKey(f.account.name, f.account.member))
  const complete = (f: LoadedFile, i: number) => !!f.read && f.read.operations.length > 0 && f.read.decimal !== 'ambiguous' && f.read.unread === 0 && f.read.otherCurrency === 0
    && !!f.file.columns && columnsReady(f.file.columns) && f.closing !== null && f.account.name !== '' && (f.account.member !== '' || f.file.account >= 0) && keys.indexOf(keys[i]) === i
  const allComplete = files.length > 0 && files.every(complete)
  const reaches = months.length > 0 && (endsAt === null || months.at(-1) === endsAt)

  return (
    <>
      <p className="note note--help">{t('data.statements.filesText')}</p>
      {!hasLoans && <p className="note note--help"><Trans i18nKey="data.statements.loansFirst" components={{ loans: <Link to="/loans" className="link-accent" /> }} /></p>}
      {files.map((f, i) => (
        <FileBlock key={f.file.id} loaded={f} members={members} recorded={recorded} repeated={f.account.name !== '' && keys.indexOf(keys[i]) !== i}
          onChange={change => onFiles(all => all.map(x => (x.id === f.file.id ? { ...x, ...change } : x)))}
          onRemove={() => onFiles(all => all.filter(x => x.id !== f.file.id))} />
      ))}
      <div className="form-actions form-actions--start">
        <label className={files.length ? 'btn btn--ghost' : 'btn btn--primary'}>
          {t(files.length ? 'data.statements.addFile' : 'data.statements.chooseFiles')}
          <input type="file" multiple accept=".csv,.tsv,.txt,text/csv,text/plain" className="sr-only" onChange={e => void pick(e)} />
        </label>
      </div>
      {allComplete && (reaches
        ? <p role="status">{t('data.statements.months', { count: months.length, months: fmtMonthRange(months) })}</p>
        : <Notice tone="warning">{endsAt ? t('data.statements.mustReach', { month: fmtMonth(endsAt) }) : t('data.statements.noMonths')}</Notice>)}
      <div className="form-actions statements__foot">
        <button type="button" className="btn btn--ghost" onClick={onBack}>{t('common.cancel')}</button>
        {files.length > 0 && <button type="button" className="btn btn--primary" disabled={reading > 0 || !allComplete || !reaches} onClick={onNext}>{t('data.statements.next')}</button>}
      </div>
    </>
  )
}

interface FileBlockProps {
  loaded: LoadedFile
  members: string[]
  recorded: { name: string; member: string }[]
  /** Another file is of the same account */
  repeated: boolean
  onChange: (change: Partial<AccountFile>) => void
  onRemove: () => void
}

function FileBlock({ loaded: { file, account, read, span, joined, currency }, members, recorded, repeated, onChange, onRemove }: FileBlockProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const shared = (name: string) => recorded.filter(a => a.name === name).length > 1
  return (
    <section className="statements__block" aria-label={file.fileName}>
      <div className="statements__file">
        <div>
          <h3 className="statements__name">{file.fileName}</h3>
          {read && span && <p className="note">{t('data.statements.operations', { count: read.operations.length })}, {t('data.statements.span', { first: fmtDayYear(span.first), last: fmtDayYear(span.last) })}</p>}
        </div>
        <button type="button" className="btn btn--quiet" onClick={onRemove}>{t('data.statements.removeFile')}{' '}<span className="sr-only">{file.fileName}</span></button>
      </div>
      {!file.table && <Notice tone="warning">{t('data.statement.unreadable')}</Notice>}
      {file.table && file.columns && (
        <>
          <StatementFormat table={file.table} columns={file.columns} ambiguous={read?.decimal === 'ambiguous'} decimal={file.decimal}
            onColumns={(columns, amounts) => onChange({ columns, ...(amounts && { decimal: undefined }) })} onDecimal={decimal => onChange({ decimal })} />
          {!!read?.unread && <Notice tone="warning">{t('data.statements.unread', { count: read.unread })}</Notice>}
          {!!read?.otherCurrency && <Notice tone="warning">{t('data.statements.otherCurrency', { count: read.otherCurrency, currency })}</Notice>}
          <div className="form-grid">
            {recorded.length > 0 && (
              <Field label={t('data.statements.account')}>
                <Select value={file.account} onChange={e => onChange({ account: Number(e.target.value) })}>
                  <option value={-1}>{t('data.statements.newAccount')}</option>
                  {recorded.map((a, i) => <option key={accountKey(a.name, a.member)} value={i}>{shared(a.name) ? `${a.name} (${ownerName(a.member) || t('data.history.noMember')})` : a.name}</option>)}
                </Select>
              </Field>
            )}
            {file.account < 0 && (
              <>
                <Field label={t('data.statements.accountName')}><input className="admin-input" value={file.name} maxLength={60} onChange={e => onChange({ name: e.target.value })} /></Field>
                {members.length > 1 && (
                  <Field label={t('data.field.owner')}>
                    <Select value={file.member} onChange={e => onChange({ member: e.target.value })}>
                      {!file.member && <option value="">{t('data.accounts.memberRequired')}</option>}
                      {members.map(m => <option key={m} value={m}>{ownerName(m)}</option>)}
                    </Select>
                  </Field>
                )}
                <Field label={t('data.field.type')}>
                  <Select value={file.class} onChange={e => onChange({ class: e.target.value })}>
                    {ACCOUNT_CLASSES.map(c => <option key={c} value={c}>{classLabel(c)}</option>)}
                  </Select>
                </Field>
              </>
            )}
            {span && !joined && (
              <Field label={t('data.statements.closing', { date: fmtDayYear(span.last) })}>
                <AmountInput label={t('data.statements.closing', { date: fmtDayYear(span.last) })} value={file.closing} onChange={closing => onChange({ closing })} unit={account.currency} signed />
              </Field>
            )}
          </div>
          {joined && <p className="note note--help">{t('data.statements.joined', { month: fmtMonth(joined.month), amount: money(joined.value, account.currency) })}</p>}
          {repeated && <Notice tone="warning">{t('data.statements.repeated')}</Notice>}
        </>
      )}
    </section>
  )
}
