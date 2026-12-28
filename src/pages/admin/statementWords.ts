import { useTranslation } from 'react-i18next'
import { currentLanguage } from '../../i18n/client'
import { decodeStatement, type StatementWords } from '../../lib/statementFile'

/** The words banks use in headers and values, in the interface language */
export function useStatementWords(): StatementWords {
  const { t } = useTranslation()
  const word = (key: keyof StatementWords) => t(`data.statement.words.${key}`)
  return { amount: word('amount'), expense: word('expense'), text: word('text'), category: word('category'), ownTransfer: word('ownTransfer'), failed: word('failed') }
}

/** The file's text; one that cannot be opened reads as empty, which says the same as a file without operations */
export async function statementText(file: File): Promise<string> {
  const bytes = await file.arrayBuffer().catch(() => new ArrayBuffer(0))
  return decodeStatement(bytes, currentLanguage() === 'ru-RU' ? 'windows-1251' : 'windows-1252')
}
