import { useCallback, useState } from 'react'
import { useMedia } from './media'
import { readItem, writeItem } from './storage'

/** The localStorage key of the side menu's chosen width, `compact` or `wide`: per browser, not a family setting. @public */
export const SIDEBAR_STORAGE_KEY = 'fc.sidebar'

/** Whether the side menu is compact: the saved choice, else icons only while the window has little room (under 1024px). */
export function useSidebarCompact(): [boolean, () => void] {
  const narrow = useMedia('(max-width: 1023px)')
  const [saved, setSaved] = useState(() => readItem('local', SIDEBAR_STORAGE_KEY))
  const compact = saved === 'compact' || (saved !== 'wide' && narrow)
  const toggle = useCallback(() => {
    const next = compact ? 'wide' : 'compact'
    writeItem('local', SIDEBAR_STORAGE_KEY, next)
    setSaved(next)
  }, [compact])
  return [compact, toggle]
}
