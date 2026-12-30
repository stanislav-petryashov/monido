import type { ReactNode } from 'react'
import '../../styles/side-split.css'

/** Inside a Card: a list and, beside it, the summary that answers for it. The summary comes first: a phone and a screen reader get the answer, then the list. Without a summary (null, still loading) the list stands alone and keeps its state when one comes. */
export function SideSplit({ label, side, children }: { label: string; side: ReactNode; children: ReactNode }) {
  return <div className={side ? 'side-split' : undefined}>
    {side && <aside className="side-split__side" aria-label={label}><div className="side-split__body">{side}</div></aside>}
    <div className="side-split__main">{children}</div>
  </div>
}
