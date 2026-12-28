import { useTranslation } from 'react-i18next'
import { Link } from '../../components/ui/Link'
import type { HoldingChange } from '../../domain/assetChanges'
import { fmtMoney, fmtPct } from '../../lib/formatters'
import { signed } from '../../lib/pageHelpers'
import { PRIVACY_MASK, usePrivacy } from '../../lib/privacy'
import { OwnerAvatar } from '../../components/ui/OwnerAvatar'
import { holdingKey, TONES, TYPES } from './tones'
import { MetaList } from '../../components/ui/MetaList'

interface HoldingsListProps {
  /** At the period's end, or the current capital's with no period */
  holdings: HoldingChange[]
  /** The assets the shares are of: the headline's total */
  total: number
  totalKnown?: boolean
  recordOf: (h: HoldingChange) => string | null
  fmt: (v: number) => string
  members: string[]
  /** The snapshot's currency: a holding in another one shows its own amount too */
  baseCurrency: string
  /** «over the month»: the period of the changes; null — no period, no change column */
  overLabel: string | null
}

/**
 * Each holding, by type (real estate, brokerage, bank, other) and largest first; the types' sums are the composition's
 * above. A row — the owner's avatar (the type's colour without one), the name as a link to its record, the type, the owner
 * and the own-currency amount, the value with its share, the change with its % of the start or why it is what it is.
 */
export function HoldingsList({ holdings, total, totalKnown = true, recordOf, fmt, members, baseCurrency, overLabel }: HoldingsListProps) {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  // a holding without a rate stays listed, its value and change unknown (the warnings above the page name it)
  const rows = TYPES.flatMap(type => holdings.filter(h => h.type === type).sort((a, b) => b.valueBase - a.valueBase))
  const share = (v: number) => fmtPct(total ? (v / total) * 100 : 0)
  const change = (c: number) => <span>{signed(c, fmt)}</span>
  const note = (h: HoldingChange) => {
    if (h.missingEnd) return t('pages.assets.incomplete')
    if (h.noRate) return t('pages.assets.noRate')
    if (h.startNoRate) return t('pages.assets.startNoRate')
    if (h.closed) return t('pages.assets.closed')
    if (!h.changeKnown) return t('pages.assets.comparisonUnavailable')
    if (h.opened) return t('pages.assets.opened')
    if (h.currencyOnly) return t('pages.assets.fxOnly', { currency: h.currency })
    if (h.change === 0) return t('pages.assets.noChange')
    return h.changePct === null ? '' : fmtPct(h.changePct, { sign: true })
  }

  return (
    <section className="card card--p mt-2" aria-labelledby="assets-holdings">
      <div className="card-hd--row">
        <h2 className="card-hd" id="assets-holdings" tabIndex={-1}>{t('pages.assets.holdingsTitle')}</h2>
      </div>
      {overLabel !== null && <div className="holdings__cols" aria-hidden="true"><span>{t('pages.assets.cols.change', { period: overLabel })}</span></div>}
      <ul>
        {rows.map(h => {
          const to = recordOf(h)
          const own = h.currency !== baseCurrency && !h.closed && !h.missingEnd ? `${hidden ? PRIVACY_MASK : fmtMoney(h.value)} ${h.currency}` : null
          return (
            <li key={holdingKey(h)} className={overLabel === null ? 'holdings__row holdings--still' : 'holdings__row'}>
              <div className="holdings__who">
                {h.member ? <OwnerAvatar member={h.member} members={members} /> : <span className="holdings__mark" aria-hidden="true"><i className={`asset-swatch asset-tone--${TONES[h.type][0]}`} /></span>}
                <div>
                  {to ? <Link to={to} className="holdings__name">{h.name}</Link> : <span className="holdings__name">{h.name}</span>}
                  <div className="holdings__meta"><MetaList items={[t(`pages.assets.one.${h.type}`), h.member, own]} /></div>
                </div>
              </div>
              <div className="holdings__val num">
                {h.valueKnown ? fmt(h.valueBase) : '—'}
                {h.valueKnown && <small>{totalKnown ? share(h.valueBase) : '—'}</small>}
              </div>
              {overLabel !== null && (
                <div className="holdings__chg num">
                  {h.changeKnown ? change(h.change) : <span>—</span>}
                  <small>{note(h)}</small>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
