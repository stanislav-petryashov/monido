import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { Zone } from '../../domain/types'
import { ZONE_COLOR, zoneTitle } from '../../lib/metricText'
import { Chip } from '../ui/Chip'

/** A health zone as a status chip; without a zone — «No data». The children replace the zone's name. */
export function ZoneChip({ zone, children }: { zone: Zone | null; children?: ReactNode }) {
  const { t } = useTranslation()
  return <Chip color={zone ? ZONE_COLOR[zone] : 'secondary'}>{children ?? (zone ? zoneTitle(zone) : t('common.noData'))}</Chip>
}

