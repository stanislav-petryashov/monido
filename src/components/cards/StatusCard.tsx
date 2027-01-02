import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { MetricKey } from '../../domain/metricCatalog'
import type { Zone } from '../../domain/types'
import { Link } from '../ui/Link'
import { CopyPromptButton } from '../../modules/claude-prompts/CopyPromptButton'
import { ZONE_COLOR, zoneTitle } from '../../lib/metricText'
import { StatRow } from './StatRow'
import { ZoneBar, ZoneScale } from './ZoneBar'
import { DisclosureChevron } from '../ui/DisclosureChevron'

export interface StatusCardProps {
  label: string
  /** The metric's usual term, inside the opened row: the row itself says it in plain words */
  term?: string
  /** What the metric means, under its term */
  meaning?: string
  /** Text, or text with a quieter unit part (`.status__unit`) */
  value: ReactNode
  /** null — the metric could not be computed */
  zone: Zone | null
  /** Said in place of a zone for a value that is known but not graded (no passive income yet); the scale is then left out */
  ungraded?: string
  thresholds: readonly [number, number, number]
  inverse: boolean
  unit: string
  advice?: string
  promptKey?: MetricKey
  /** The address anchor: `/page#id` leads to this card */
  id?: string
  /** The address names this card: it takes the focus and is outlined */
  target?: boolean
  /** The same metric over other windows, under the value */
  rows?: readonly { label: string; value: string }[]
  /** The page that owns the metric's trend and detail */
  link?: { to: string; label: string }
  /** Why the value is missing and where to fix it, under the advice */
  note?: ReactNode
  /** What the figure counts, where another one could be taken for it; unlike `note` it does not open the card */
  about?: string
}

/** A row of Financial health: the metric's zone, value and assessment stay visible; the borders of the zones and the advice open in place. */
export function StatusCard({ label, term, meaning, value, zone, ungraded, thresholds, inverse, unit, advice, promptKey, id, target, rows, link, note, about }: StatusCardProps) {
  const { t } = useTranslation()
  const color = zone ? ZONE_COLOR[zone] : 'secondary'
  return <details className="status" id={id} tabIndex={target ? -1 : undefined} open={target || !!note || undefined}>
    <summary>
      <span className="status__label">{label}</span>
      {!ungraded && <ZoneScale zone={zone} />}
      <span className="status__grade">
        <strong className="status__value">{value}</strong>
        <span className="status__rating" data-color={color} style={{ color: `var(--${color}-text)` }}>{zone ? zoneTitle(zone) : ungraded ?? t('common.noData')}</span>
      </span>
      <DisclosureChevron size={16} />
    </summary>
    <div className="status__body">
      {!ungraded && <ZoneBar zone={zone} thresholds={thresholds} inverse={inverse} unit={unit} />}
      <div className="status__notes">
        {term && <p className="note">{term}</p>}
        {meaning && <p className="note">{meaning}</p>}
        {rows?.map(r => <StatRow key={r.label} label={r.label} value={r.value} />)}
        {advice && <p className="status__advice">{advice}</p>}
        {note && <p className="status__advice">{note}</p>}
        {about && <p className="note">{about}</p>}
        {link && <Link to={link.to} className="link-accent status__link">{link.label}</Link>}
        {promptKey && <CopyPromptButton metric={promptKey} />}
      </div>
    </div>
  </details>
}
