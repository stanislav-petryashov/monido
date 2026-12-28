import { useTranslation } from 'react-i18next'
import { propertyTotal, type PropertyEquity } from '../../../domain/realEstate'
import { useMoney } from '../../../lib/privacy'
import { OwnerAvatar } from '../../../components/ui/OwnerAvatar'
import { useSignedMoney } from './money'
import '../../../styles/assets.css'
import '../../../styles/accounts.css'
import '../../../styles/real-estate.css'
import { MetaList } from '../../../components/ui/MetaList'
import { useSeveralCurrencies } from '../../../lib/useFinanceData'

/** A property as the list shows it */
export interface ListProperty {
  name: string
  /** The owner; '' — none */
  member: string
  currency: string
  /** The latest valuation in the property's currency; undefined — none */
  value: number | undefined
  /** Its year; null — none */
  year: number | null
  /** The latest valuation's change against the one before (the first: against the price); null — none */
  change: number | null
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
 * avatar, the name, the latest valuation, «owner, currency, value for <year>», the latest valuation's change and, for
 * a property with a linked loan, its equity. Keeps `side-list` / `side-list__item`: the record pane hides and refocuses through them.
 */
export function PropertyList({ label, properties, members, baseCurrency, selected, onSelect, empty }: PropertyListProps) {
  const { t } = useTranslation()
  const several = useSeveralCurrencies()
  const money = useMoney()
  const signedMoney = useSignedMoney()
  const total = propertyTotal(properties.map(p => p.valueBase))
  const missingSnapshot = properties.some(p => p.missing === 'snapshot')
  const missingConversion = properties.some(p => p.missing === 'conversion')
  return (
    <div className="side-list acc-list" role="group" aria-label={label}>
      <div className="acc-group__hd">
        <span className="acc-group__title"><i className="asset-swatch asset-tone--re" aria-hidden="true" />{label}</span>
        {properties.length > 0 && <span className="num">{total === null || !baseCurrency ? '—' : money(total, baseCurrency)}</span>}
      </div>
      {properties.map(p => (
        <button key={p.name} type="button" aria-current={p.name === selected ? 'true' : undefined}
          className="side-list__item record-row record-row--property" onClick={() => onSelect(p.name)}>
          {p.member ? <OwnerAvatar member={p.member} members={members} /> : <span className="lane__avatar holdings__noOwner" aria-hidden="true" />}
          <span className="record-row__name">{p.name}</span>
          <span className="record-row__bal num">{p.value === undefined ? '' : money(p.value, p.currency)}</span>
          <span className="record-row__meta"><MetaList items={[p.member, several && p.currency, p.year !== null && t('modules.real_estate.valuationOf', { year: p.year })]} /></span>
          {p.change !== null && p.year !== null && <span className="record-row__chg num">{t('modules.real_estate.changeFor', { change: signedMoney(p.change, p.currency), year: p.year })}</span>}
          {p.equity && baseCurrency && (
            <span className="re-row__eq">{t('modules.real_estate.equityOf', { equity: p.equity.equityBase === null ? '—' : money(p.equity.equityBase, baseCurrency) })}</span>
          )}
        </button>
      ))}
      {missingSnapshot && <p>{t('modules.real_estate.notInSnapshot')}</p>}
      {missingConversion && <p>{t('modules.real_estate.noConversion')}</p>}
      {properties.length === 0 && <p className="empty">{empty}</p>}
    </div>
  )
}
