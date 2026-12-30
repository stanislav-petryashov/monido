import { IconCheck } from '@tabler/icons-react'
import '../../styles/side-split.css'

/** The state of a row at its start: a tick once it is done, an empty circle until then */
export function DoneMark({ done, label }: { done: boolean; label: string }) {
  return done
    ? <span className="done-mark done-mark--on"><IconCheck size={18} stroke={2.2} role="img" aria-label={label} /></span>
    : <span className="done-mark" aria-hidden="true" />
}
