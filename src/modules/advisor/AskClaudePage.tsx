import { PageError } from '../../components/PageError'
import { Loading } from '../../components/ui/Loading'
import { CopyPromptButton } from '../claude-prompts/CopyPromptButton'
import { useSnapshot } from '../../lib/useFinanceData'
import { Disclosure, DisclosureGroup } from '../../components/ui/Disclosure'
import { useId, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { IconCopy } from '@tabler/icons-react'
import '../../styles/admin.css'
import './advisor.css'
import { useToast } from '../../lib/notifyState'
import { copyText } from '../../lib/clipboard'
import { Card } from '../../components/ui/Card'
import { SideSplit } from '../../components/ui/SideSplit'
import { fmtCurrency, fmtMonthName } from '../../lib/formatters'
import { examplePrices, exampleMonth } from './examples'
import { useGuide } from './useConnector'

const CAN = [1, 2, 3]
const CANNOT = [1, 2, 3]
const RULES = [1, 2, 3, 4]

/** A heading and the list it names. */
function Group({ title, children, ordered = false }: { title: string; children: ReactNode; ordered?: boolean }) {
  const id = useId()
  const List = ordered ? 'ol' : 'ul'
  return (
    <section className="ask-guide-section" aria-labelledby={id}>
      <h3 id={id} className="advisor-subhead">{title}</h3>
      <List aria-labelledby={id} className="advisor-list">{children}</List>
    </section>
  )
}

/** Copies `text` and says whether it worked. */
function useCopy() {
  const { t } = useTranslation()
  const toast = useToast()
  return async (text: string) => {
    if (await copyText(text)) toast.success(t('modules.advisor.copied'))
    else toast.error(t('modules.advisor.copyFailed'))
  }
}

/** The full English guide Claude reads: fetched on the first open, copyable. */
function GuideBlock() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const guide = useGuide(open)
  const copy = useCopy()
  const bodyId = useId()
  return (
    <div className="advisor-guide">
      <div className="form-actions form-actions--start">
        <button type="button" className="btn btn--ghost" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen(o => !o)}>
          {t(open ? 'modules.advisor.use.guideHide' : 'modules.advisor.use.guideShow')}
        </button>
        {open && guide.data !== undefined && (
          <button type="button" className="btn btn--ghost" onClick={() => void copy(guide.data)}>{t('modules.advisor.use.guideCopy')}</button>
        )}
      </div>
      <div id={bodyId}>
        {open && (guide.isError
          ? <PageError className="reminder-state" />
          : guide.data === undefined
            ? <Loading className="reminder-state" />
            : <pre className="advisor-guide__text" lang="en" tabIndex={0}>{guide.data}</pre>)}
      </div>
    </div>
  )
}

/** What Claude can and cannot do, its rules, the guide, the disclaimer. */
function UseBlock() {
  const { t } = useTranslation()
  return (
    <>
      <Group title={t('modules.advisor.use.canTitle')}>
        {CAN.map(n => <li key={n}>{t(`modules.advisor.use.can.${n}`)}</li>)}
      </Group>
      <Group title={t('modules.advisor.use.cannotTitle')}>
        {CANNOT.map(n => <li key={n}>{t(`modules.advisor.use.cannot.${n}`)}</li>)}
      </Group>
      <Group title={t('modules.advisor.use.rulesTitle')}>
        {RULES.map(n => <li key={n}>{t(`modules.advisor.use.rules.${n}`)}</li>)}
      </Group>
      <GuideBlock />
      <p className="reminder-state">{t('modules.advisor.use.disclaimer')}</p>
      <p className="reminder-state">{t('modules.advisor.use.privacy')}</p>
    </>
  )
}

/** What one can ask, in the family's currency; drawn once the snapshot says which it is. */
function Examples() {
  const { t } = useTranslation()
  const id = useId()
  const copy = useCopy()
  const snapshot = useSnapshot().data
  if (!snapshot) return null
  const { car, mortgage, currency } = examplePrices(snapshot)
  return <>
    <h2 id={id} className="panel-title">{t('modules.advisor.use.examplesTitle')}</h2>
    <ul aria-labelledby={id} className="row-list">
      {[
        t('modules.advisor.use.examples.1', { amount: fmtCurrency(car, currency) }),
        t('modules.advisor.use.examples.2', { amount: fmtCurrency(mortgage, currency) }),
        t('modules.advisor.use.examples.3'),
        t('modules.advisor.use.examples.4', { month: fmtMonthName(exampleMonth(snapshot)) }),
      ].map(question => <li key={question} className="row-list__row"><span className="row-list__text">{question}</span><button type="button" className="icon-btn" aria-label={t('modules.advisor.copyQuestion', { question })} onClick={() => void copy(question)}><IconCopy size={18} stroke={1.75} aria-hidden="true" /></button></li>)}
    </ul>
  </>
}

/** Advisor: examples of what to ask beside a question to copy, then what Claude can do; connecting one's own Claude is in Settings. */
export function AskClaudePage() {
  const { t } = useTranslation()
  return <>
    <Card>
      <SideSplit label={t('modules.advisor.manual.heading')} side={<ManualQuestion />}>
        <Examples />
      </SideSplit>
    </Card>
    <DisclosureGroup>
      <Disclosure title={t('modules.advisor.use.title')}>
        <UseBlock />
      </Disclosure>
    </DisclosureGroup>
  </>
}

/** The manual route uses the same deliberate preview/copy contract as metric cards. */
function ManualQuestion() {
  const { t } = useTranslation()
  const snapshot = useSnapshot()
  return <>
    <div className="side-split__block">
      <h2 className="side-split__title">{t('modules.advisor.manual.heading')}</h2>
      <p>{t('modules.advisor.manual.text')}</p>
    </div>
    {snapshot.isPending ? <Loading className="advisor-state" /> : snapshot.isError ? <PageError className="advisor-state" />
      : <CopyPromptButton metric="net_worth" label={t('modules.advisor.manual.preview')} />}
    <p className="note">{t('modules.advisor.manual.note')}</p>
  </>
}
