import { useTranslation } from 'react-i18next'
import type { Zone } from '../../domain/types'
import { fmtNum } from '../../lib/formatters'
import { zoneTitle } from '../../lib/metricText'
import '../../styles/status-card.css'

const ORDER: Zone[] = ['red', 'amber', 'green', 'excellent']
const segment = (z: Zone, zone: Zone | null) => z === zone ? `zones__seg zones__seg--on zones__seg--${z}` : 'zones__seg'

/** The four zones alone, the current one lit: beside a value whose words already name the zone */
export function ZoneScale({ zone }: { zone: Zone | null }) {
  return <span className="status__scale" aria-hidden="true">{ORDER.map(z => <i key={z} className={segment(z, zone)} />)}</span>
}

interface ZoneBarProps {
  zone: Zone | null
  /** Thresholds [a, b, c] from zoneThresholds() */
  thresholds: readonly [number, number, number]
  /** «Less is better»: the bad zone is above threshold c */
  inverse: boolean
  /** Label suffix: '%', ' mo', '×' */
  unit: string
}

/** Four zones from «bad» to «excellent» with a word over each and its thresholds under it; the current one is filled. */
export function ZoneBar({ zone, thresholds, inverse, unit }: ZoneBarProps) {
  const { t } = useTranslation()
  const [a, b, c] = thresholds.map(v => fmtNum(Math.round(v) || 0, 0))
  const labelsWith = (end: string) => inverse
    ? [t('cards.zone.from', { value: `${c}${end}` }), `${b}–${c}${end}`, `${a}–${b}${end}`, t('cards.zone.upTo', { value: `${a}${end}` })]
    : [t('cards.zone.upTo', { value: `${a}${end}` }), `${a}–${b}${end}`, `${b}–${c}${end}`, t('cards.zone.from', { value: `${c}${end}` })]
  // a word (" mo of income") does not fit a quarter of a card and the value above names it; a sign does
  const labels = labelsWith(unit.startsWith(' ') ? '' : unit)
  const thresholdText = labelsWith(unit).join(', ')
  const name = zone ? t('cards.zone.known', { zone: zoneTitle(zone), thresholds: thresholdText }) : t('cards.zone.unknown', { thresholds: thresholdText })
  return (
    <div className="zones" role="img" aria-label={name}>
      {ORDER.map((z, i) => (
        <div key={z} className="zones__col">
          <span className="zones__word">{zoneTitle(z)}</span>
          <div className={segment(z, zone)} />
          <span className="zones__label">{labels[i]}</span>
        </div>
      ))}
    </div>
  )
}
