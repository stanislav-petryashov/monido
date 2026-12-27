import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { browser } from '../../lib/browser'
import { PageSkeleton, Skeleton } from './Skeleton'

/** After this long a whole page that still loads says so and offers another try; public/theme-init.js waits as long */
const SLOW_MS = 10_000

function SlowNotice() {
  const { t } = useTranslation()
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(timer)
  }, [])
  return slow && <div className="slow-load" role="alert"><p>{t('common.slow')}</p><button type="button" className="btn btn--ghost" onClick={browser.reload}>{t('common.pageRetry')}</button></div>
}

/**
 * The loading state: grey placeholders where the content will come, the words only for a screen reader (role="status").
 * No className: a whole page, the page skeleton. A className: a section's own box, three lines in it.
 * A whole page says when it takes long. quiet: the app's first moments before the shell (sign-in check, settings), where any shape would only flash.
 */
export function Loading({ className, quiet = false }: { className?: string; quiet?: boolean }) {
  const { t } = useTranslation()
  if (quiet) return <><div className="sr-only" role="status">{t('common.loading')}</div><SlowNotice /></>
  if (!className) return <><SlowNotice /><PageSkeleton /></>
  return (
    <div className={className} role="status">
      <span className="sr-only">{t('common.loading')}</span>
      <div className="skeleton-lines" aria-hidden="true">
        <Skeleton width="64%" height={14} /><Skeleton width="48%" height={14} /><Skeleton width="32%" height={14} />
      </div>
    </div>
  )
}
