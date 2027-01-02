import { useEffect, useRef, type ReactNode } from 'react'
import { Trans } from 'react-i18next'
import { PACKAGE_URL } from '../../lib/imageRepo'
import { PHONE, useMedia } from '../../lib/media'
import { consumePageFocus } from '../../lib/pageFocus'
import { isDistorting } from '../../lib/snapshotSelectors'
import { useWarnings } from '../../lib/useFinanceData'
import { useVersion } from '../../lib/version'
import { DemoPill } from '../demo/DemoPill'
import { PrivacyToggle } from './PrivacyToggle'
import { WarningsMenu } from './WarningsMenu'

interface TitleRowProps {
  title: string
  /** The line under the title: the data month and the rate (`Freshness`) */
  subtitle?: ReactNode
  /** The screen's main action (`RouteDef.primary`) */
  primary?: ReactNode
  /** The dashboard's currency pills */
  actions?: ReactNode
  /** `false`: a screen without figures has no notices and no privacy eye */
  tools?: boolean
}

const UPDATE_COMMAND = 'docker compose pull && docker compose up -d'

/**
 * The row at the top of every page, in place of a top bar: the title (`#page-title`, the focus target on navigation) with its subtitle, and at the end the demo
 * pill, the notices, the privacy eye, the currency pills and, last, the screen's primary action. On a phone the currency is a menu before the eye. Nothing pins.
 */
export function TitleRow({ title, subtitle, primary, actions, tools = true }: TitleRowProps) {
  const titleRef = useRef<HTMLHeadingElement>(null)
  useEffect(() => { if (titleRef.current) consumePageFocus(titleRef.current) }, [])
  const warnings = useWarnings()
  const phone = useMedia(PHONE)
  const { data: version } = useVersion()
  const notices = version?.behind && version.latest
    ? [{
        key: 'update',
        content: (
          <Trans
            i18nKey="common.updateNotice"
            values={{ version: version.latest, command: UPDATE_COMMAND }}
            components={{ pkg: <a href={PACKAGE_URL} className="link-accent" target="_blank" rel="noopener noreferrer" />, code: <code /> }}
          />
        ),
      }]
    : []
  return (
    <div className="title-row">
      <h1 ref={titleRef} id="page-title" className="title-row__title" tabIndex={-1}>{title}</h1>
      <div className="title-row__tools">
        <DemoPill />
        {/* the remarks that distort the totals are the banner under the row; a short history is no remark at all */}
        {tools && <WarningsMenu warnings={(warnings.data ?? []).filter(w => !isDistorting(w) && w.code !== 'short_history')} notices={notices} />}
        {phone && actions}
        {tools && <PrivacyToggle />}
      </div>
      {subtitle ? <p className="title-row__subtitle">{subtitle}</p> : null}
      {(primary || (actions && !phone)) && <div className="title-row__end">
        {!phone && actions}
        {primary}
      </div>}
    </div>
  )
}
