import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

interface PageErrorProps {
  /** A layout of its own inside a section; without it the message is a card in place of the page */
  className?: string
  children?: ReactNode
  onRetry?: () => void
  retrying?: boolean
  retryLabel?: string
}

/** A message that the page's or a section's data failed to load. */
export function PageError({ children, onRetry, retrying = false, retryLabel, className }: PageErrorProps) {
  const { t } = useTranslation()
  const page = className === undefined && onRetry !== undefined
  return (
    <div className={className ?? (page ? 'card card--p page-message' : 'page-error')}>
      <div role="alert">{children ?? t(onRetry ? 'common.pageLoadError' : 'common.loadError')}</div>
      {onRetry && <button type="button" className={page ? 'btn btn--primary' : 'btn btn--ghost'} disabled={retrying} onClick={onRetry}>{retryLabel ?? t('common.pageRetry')}</button>}
    </div>
  )
}
