import { useRef } from 'react'
import { useTranslation } from 'react-i18next'

interface ShowAllProps {
  expanded: boolean
  onToggle: () => void
  /** The id of the list or table it extends */
  controls: string
  /** "Show all 24 months": the thing and its total */
  label: string
  className?: string
}

/** Under a truncated list: "Show all N <things>" / "Show fewer". It extends a list; a section that folds is a Disclosure. */
export function ShowAll({ expanded, onToggle, controls, label, className }: ShowAllProps) {
  const { t } = useTranslation()
  const ref = useRef<HTMLButtonElement>(null)
  return (
    <button
      ref={ref} type="button" className={`btn btn--quiet btn--flush${className ? ` ${className}` : ''}`} aria-expanded={expanded} aria-controls={controls}
      onClick={() => {
        onToggle()
        // the list above just got shorter: keep the button under the pointer's eye
        if (expanded) requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'nearest' }))
      }}
    >
      {expanded ? t('common.showFewer') : label}
    </button>
  )
}
