import { ownerName } from '../../../lib/ownerName'
import { useTranslation } from 'react-i18next'
import { propertyTotal, type PropertyEquity } from '../../../domain/realEstate'
import { useMoney } from '../../../lib/privacy'
import { OwnerAvatar } from '../../../components/ui/OwnerAvatar'
import '../../../styles/accounts.css'
import '../../../styles/real-estate.css'

/** A property as the list shows it */
export interface ListProperty {
  name: string
  /** The owner; '' — none */
  member: string
  currency: string
  /** The latest valuation in the property's currency; undefined — none */
  value: number | undefined
  /** Its value in the snapshot's currency there; null — not in the snapshot, or no rate */
  valueBase: number | null
  /** Why its base value is unavailable. */
  missing: 'snapshot' | 'conversion' | null
  /** Its equity with a linked loan; null — none */
  equity: PropertyEquity | null
}

interface PropertyListProps {
  label: string
  /** Largest first */
  properties: ListProperty[]
  /** The family in its order: the owners' tints */
  members: string[]
  /** The snapshot's currency; null — no snapshot yet */
  baseCurrency: string | null
  selected: string | null
  onSelect: (name: string) => void
  empty: string
}

/**
 * The Real estate list: «Properties» with their total in the snapshot's currency, a row per property — the owner's
 * avatar (while any property has an owner), the name and the latest valuation, under them the owner and the equity (all of
 * the value without a linked loan). Keeps `side-list` / `side-list__item`: the record pane hides and refocuses through them.
 */
export function PropertyList({ label, properties, members, baseCurrency, selected, onSelect, empty }: PropertyListProps) {
  const { t } = useTranslation()
  const money = useMoney()
  const total = propertyTotal(properties.map(p => p.valueBase))
  const missingSnapshot = properties.some(p => p.missing === 'snapshot')
  const missingConversion = properties.some(p => p.missing === 'conversion')
  const owned = properties.some(p => p.member)
  return (
    <div className="side-list acc-list" role="group" aria-label={label}>
      <div className="acc-group__hd">
        <h2 className="acc-group__title">{label}</h2>
        {properties.length > 0 && <span className="num">{total === null || !baseCurrency ? '—' : money(total, baseCurrency)}</span>}
      </div>
      {properties.map(p => (
        <button key={p.name} type="button" aria-current={p.name === selected ? 'true' : undefined}
          className={owned ? 'side-list__item record-row' : 'side-list__item record-row record-row--plain'} onClick={() => onSelect(p.name)}>
          {p.member ? <OwnerAvatar member={p.member} members={members} /> : owned && <span className="lane__avatar holdings__noOwner" aria-hidden="true" />}
          <span className="record-row__name">{p.name}</span>
          <span className="record-row__bal num">{p.value === undefined ? '' : money(p.value, p.currency)}</span>
          <span className="record-row__meta">{[
            p.member && ownerName(p.member),
            baseCurrency && (p.equity ? t('modules.real_estate.equityOf', { equity: p.equity.equityBase === null ? '—' : money(p.equity.equityBase, baseCurrency) }) : p.missing !== 'snapshot' && t('modules.real_estate.allOwn')),
          ].filter(Boolean).join(', ')}</span>
        </button>
      ))}
      {missingSnapshot && <p>{t('modules.real_estate.notInSnapshot')}</p>}
      {missingConversion && <p>{t('modules.real_estate.noConversion')}</p>}
      {properties.length === 0 && <p className="empty">{empty}</p>}
    </div>
  )
}
