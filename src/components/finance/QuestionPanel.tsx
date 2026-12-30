import type { ReactNode } from 'react'
import { PRIVACY_MASK, usePrivacy } from '../../lib/privacy'
import '../../styles/finance.css'

/** A question's answer in a Disclosure row, which is its frame and already says the question. Private content is unmounted, including accessible charts. */
export function QuestionAnswer({ lead, answer, children, id }: { /** The choice the answer depends on, above it */ lead?: ReactNode; answer?: ReactNode; children?: ReactNode; id?: string }) {
  const { hidden } = usePrivacy()
  const body = hidden ? <p>{PRIVACY_MASK}</p> : <>
    {lead}
    {answer && <p className="financial-question__answer">{answer}</p>}
    {children}
  </>
  return id ? <section id={id} className="financial-answer">{body}</section> : body
}
