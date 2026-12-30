import { IconBuilding, IconBuildingBank, IconCar, IconChartLine, IconCoins, IconCreditCard, IconDots, IconHomeDollar, type TablerIcon } from '@tabler/icons-react'

const ICONS: Record<string, TablerIcon> = {
  real_estate: IconBuilding, bank: IconBuildingBank, broker: IconChartLine, other: IconCoins,
  mortgage: IconHomeDollar, car: IconCar, consumer: IconCreditCard, rest: IconDots,
}

/** The icon of a holding's or a loan's type */
export const rowIcon = (type: string): TablerIcon => ICONS[type] ?? IconCreditCard
