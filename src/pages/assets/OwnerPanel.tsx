import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { MetaList } from '../../components/ui/MetaList'
import { OwnerAvatar } from '../../components/ui/OwnerAvatar'
import type { AssetChanges, HoldingChange } from '../../domain/assetChanges'
import { fmtMoney, fmtPct } from '../../lib/formatters'
import { ownerName } from '../../lib/ownerName'
import { signed } from '../../lib/pageHelpers'
import { PRIVACY_MASK, usePrivacy } from '../../lib/privacy'
import { holdingKey, ownerKey } from './tones'

interface OwnerPanelProps {
  owner: string
  holdings: HoldingChange[]
  /** The owner's figures (holdingGroups by member) */
  group: AssetChanges['groups']['member'][number]
  /** The family's assets the share is of; null — not known */
  total: number | null
  /** One owner holds everything: the panel needs no name and no second total */
  alone: boolean
  members: string[]
  baseCurrency: string
  /** Whether there is a period to compare with */
  compared: boolean
  /** The key of what the chart shows: `ownerKey`, `holdingKey` or null */
  selected: string | null
  onSelect: (key: string) => void
  fmt: (v: number) => string
}

/** What one owner has (or the family jointly): the sum with its share and change, then a row per account and property. A press shows it on the page's chart. */
export function OwnerPanel({ owner, holdings, group, total, alone, members, baseCurrency, compared, selected, onSelect, fmt }: OwnerPanelProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const titleId = useId()
  const current = (key: string) => (key === selected ? 'true' as const : undefined)
  const changed = (known: boolean, change: number) => (!compared ? null : !known ? '—' : change === 0 ? t('pages.assets.noChange') : signed(change, fmt))
  /** Why a row's value or change is what it is, when the figures alone do not say */
  const reason = (h: HoldingChange) => {
    if (h.missingEnd) return t('pages.assets.missing')
    if (h.noRate) return t('pages.assets.noRate')
    if (!compared) return null
    if (h.startNoRate) return t('pages.assets.startNoRate')
    if (h.closed) return t('pages.assets.closed')
    if (!h.changeKnown) return t('pages.assets.comparisonUnavailable')
    if (h.opened) return t('pages.assets.opened')
    return h.currencyOnly ? t('pages.assets.fxOnly', { currency: h.currency }) : null
  }
  const name = owner ? ownerName(owner) : t('pages.netWorth.noMember')
  return (
    <section className="card card--p owner-panel" {...(alone ? { 'aria-label': t('pages.assets.holdingsTitle') } : { 'aria-labelledby': titleId })}>
      {!alone && (
        <button type="button" className="side-list__item record-row record-row--change record-row--head owner-panel__head" aria-current={current(ownerKey(owner))} onClick={() => onSelect(ownerKey(owner))}>
          <OwnerAvatar member={owner} members={members} name={name} />
          <span id={titleId} className="record-row__name">{name}</span>
          <span className="record-row__bal num">{group.valueKnown ? fmt(group.valueBase) : '—'}</span>
          <span className="record-row__meta">{group.valueKnown && total ? t('pages.assets.shareOf', { share: fmtPct((group.valueBase / total) * 100) }) : ''}</span>
          <span className="record-row__chg num">{changed(group.changeKnown, group.change)}</span>
        </button>
      )}
      <ul>
        {holdings.map(h => {
          const key = holdingKey(h)
          const own = h.currency !== baseCurrency && !h.closed && !h.missingEnd ? `${hidden ? PRIVACY_MASK : fmtMoney(h.value)} ${h.currency}` : null
          return (
            <li key={key}>
              <button type="button" className="side-list__item record-row record-row--plain record-row--change" aria-current={current(key)} onClick={() => onSelect(key)}>
                <span className="record-row__name">{h.name}</span>
                <span className="record-row__bal num">{h.valueKnown ? fmt(h.valueBase) : '—'}</span>
                <span className="record-row__meta"><MetaList items={[t(`pages.assets.one.${h.type}`), own, reason(h)]} /></span>
                <span className="record-row__chg num">{changed(h.changeKnown, h.change)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
