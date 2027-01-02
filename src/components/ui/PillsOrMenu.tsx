import { PHONE, useMedia } from '../../lib/media'
import { RadioMenu } from './RadioMenu'
import { SegmentedPills, type SegmentedPillsProps } from './SegmentedPills'

/** A page's switch: pills, and on a phone one button with the choice that opens the rest, so the figures start higher. */
export function PillsOrMenu<T extends string | null>({ text, ...pills }: SegmentedPillsProps<T> & { text: (item: T) => string }) {
  const phone = useMedia(PHONE)
  if (!phone) return <SegmentedPills label={text} {...pills} />
  const value = pills.active as T
  return <RadioMenu value={value} options={pills.items.map(item => ({ value: item, label: text(item) }))} onChange={pills.onSelect} label={pills.ariaLabel} triggerText={text(value)} />
}
