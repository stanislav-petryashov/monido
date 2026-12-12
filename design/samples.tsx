import { OwnerAvatar } from '../src/components/ui/OwnerAvatar'
import '../src/styles/accounts.css'
import '../src/styles/finance.css'
import type { ComponentProps } from 'react'
import { useTranslation } from 'react-i18next'
import { routesFor } from '../src/routes'
import { TitleRow } from '../src/components/layout/TitleRow'
import { Freshness } from '../src/components/layout/Freshness'
import { CurrencySwitch } from '../src/components/layout/CurrencySwitch'
import { Sidebar } from '../src/components/layout/Sidebar'
import { BottomBar } from '../src/components/layout/BottomBar'
import { WindowChart } from '../src/pages/overview/WindowChart'
import { CloseOwnerGroup } from '../src/pages/admin/CloseOwnerGroup'
import { AmountInput } from '../src/pages/admin/ui/AmountInput'
import { DisclosureChevron } from '../src/components/ui/DisclosureChevron'
import { fmtCurrencyCents, fmtDay } from '../src/lib/formatters'
import { useDashboard } from '../src/lib/dashboardState'
import { onMediaChange, PHONE, useMedia } from '../src/lib/media'
// Stateful samples for the catalog: the real components with a little local state, or behind a button when they block
// the page (a modal). Components only (react-refresh).
import { IconCalendar } from '@tabler/icons-react'
import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Dialog } from '../src/components/ui/Dialog'
import { PasswordInput } from '../src/components/ui/PasswordInput'
import { RadioMenu } from '../src/components/ui/RadioMenu'
import { SegmentedPills } from '../src/components/ui/SegmentedPills'
import { Switch } from '../src/components/ui/Switch'
import { useModalDialog } from '../src/components/ui/useModalDialog'
import { useConfirm, useToast } from '../src/lib/notifyState'
import { PRIVACY_MASK, usePrivacy } from '../src/lib/privacy'

export function SwitchSample({ disabled = false }: { disabled?: boolean }) {
  const [on, setOn] = useState(true)
  const { t } = useTranslation()
  const label = t('data.general.trackFlows')
  return <label className="family-toggle"><span>{label}</span><Switch checked={on} label={label} disabled={disabled} onChange={setOn} /></label>
}

const PERIODS = ['month', 'quarter', 'year', 'all'] as const
export function PillsSample({ withDisabled = false, appearance }: { withDisabled?: boolean; appearance?: 'history' }) {
  const [active, setActive] = useState<(typeof PERIODS)[number]>('month')
  return <SegmentedPills appearance={appearance} items={PERIODS} active={active} onSelect={setActive} ariaLabel="Period"
    disabledReason={withDisabled ? p => (p === 'all' ? 'No history yet' : undefined) : undefined} />
}

export function OwnerPillsSample() {
  const [owner, setOwner] = useState<string | null>(null)
  const { t } = useTranslation()
  const members = ['Alex', 'Sam']
  return <SegmentedPills appearance="owners" items={[null, ...members]} active={owner} onSelect={setOwner}
    ariaLabel={t('data.accounts.ownerFilter')} label={m => m === null ? t('pages.overview.balances.family') : <><OwnerAvatar member={m} members={members} />{m}</>} />
}

export function RadioMenuSample() {
  const [value, setValue] = useState<'dmy' | 'mdy' | 'ymd'>('dmy')
  return <RadioMenu value={value} onChange={setValue} label="Date format" triggerIcon={IconCalendar}
    options={[{ value: 'dmy', label: '31.12.2026' }, { value: 'mdy', label: '12/31/2026' }, { value: 'ymd', label: '2026-12-31' }]} />
}

export function PasswordSample({ invalid = false }: { invalid?: boolean }) {
  const [value, setValue] = useState('')
  const id = useId()
  return <span><span id={id} className="sr-only">Family password</span><PasswordInput value={value} onChange={setValue} invalid={invalid} aria-labelledby={id} /></span>
}

function OpenDialog({ onDone }: { onDone: () => void }) {
  const first = useRef<HTMLButtonElement>(null)
  const { dialogRef, close } = useModalDialog(first)
  return <Dialog dialogRef={dialogRef} className="form-dialog" onClose={onDone} onDismiss={() => close()} aria-labelledby="dc-dialog-title">
    <h2 id="dc-dialog-title" className="form-dialog__title">A sample dialog</h2>
    <p className="form-dialog__text">It floats on --raised with --shadow-float and blocks the page until closed.</p>
    <button ref={first} type="button" className="btn btn--primary" onClick={() => close()}>Close</button>
  </Dialog>
}

/** A modal blocks the page: it opens on demand */
export function DialogSample() {
  const [open, setOpen] = useState(false)
  // the button stays mounted, so the native dialog returns the focus to it when it closes
  return <><button type="button" className="btn" onClick={() => setOpen(true)}>Open the dialog</button>{open && <OpenDialog onDone={() => setOpen(false)} />}</>
}

export function ConfirmSample({ tone }: { tone: 'danger' | 'warning' }) {
  const confirm = useConfirm()
  return <button type="button" className="btn" onClick={() => void confirm({ title: 'Delete the account?', text: 'Its balances go with it.', confirmLabel: 'Delete', tone })}>Ask to confirm ({tone})</button>
}

export function ToastSample({ tone }: { tone: 'success' | 'error' }) {
  const toast = useToast()
  return <button type="button" className="btn" onClick={() => (tone === 'success' ? toast.success('Saved', 'The month is closed.') : toast.error('Not saved', new Error('The server did not answer.')))}>Show a {tone} toast</button>
}

/** A field with its own state: the real control, typed into on the page */
export function Stateful({ initial, children }: { initial: string; children: (value: string, set: (v: string) => void) => ReactNode }) {
  const [value, setValue] = useState(initial)
  return <>{children(value, setValue)}</>
}

/** A form window behind a button, as the screens open it */
export function FormDialogSample({ render }: { render: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  return <><button type="button" className="btn" onClick={() => setOpen(true)}>Open the form</button>{open && render(() => setOpen(false))}</>
}

/** A sample's amounts, masked while the catalog's privacy switch is on, as the app's own figures are: `<Amounts>{a => <X value={a('$1')} />}</Amounts>` */
export function Amounts({ children }: { children: (amount: (value: string) => string) => ReactNode }) {
  const { hidden } = usePrivacy()
  return <>{children(value => (hidden ? PRIVACY_MASK : value))}</>
}

export function CloseOwnerGroupSample() {
  const { t } = useTranslation()
  const { hidden } = usePrivacy()
  const [expanded, setExpanded] = useState(false)
  const [balance, setBalance] = useState('')
  const panel = useId()
  const amount = (n: number) => hidden ? PRIVACY_MASK : fmtCurrencyCents(n, 'RUB')
  const balanceLabel = t('data.close.balanceAt', { date: fmtDay('2026-10-31') })
  return <CloseOwnerGroup member="Alex" members={['Alex']} month="2026-10" flows>
    <tr>
      <td><span className="close-table__account">Monido Bank</span><span className="close-table__meta">{fmtDay('2026-09-30')}: {amount(68400)}</span></td>
      <td className="td-num close-table__balance" data-label={balanceLabel}><AmountInput label={balanceLabel} value={balance} onChange={setBalance} unit="RUB" signed /></td>
      <td className="close-ops">
        <button type="button" className="btn btn--quiet close-ops__toggle" aria-label={t('data.close.operations')} aria-expanded={expanded} aria-controls={panel} onClick={() => setExpanded(!expanded)}>
          <span className="close-ops__summary">
            <span className="close-ops__income">{t('charts.income')} <b>{hidden ? PRIVACY_MASK : '+' + amount(92000)}</b></span>
            <span className="close-ops__expense">{t('data.field.expense')} <b>{hidden ? PRIVACY_MASK : '−' + amount(65000)}</b></span>
          </span><DisclosureChevron />
        </button>
      </td>
      <td className="td-actions" />
    </tr>
    {expanded && <tr id={panel} className="close-ops__panel"><td colSpan={4}><div className="close-ops__fields">
      {(['active', 'passive', 'expense'] as const).map((key, i) => <div key={key} className="close-ops__field">
        <span className={'close-ops__' + (key === 'expense' ? 'expense' : 'income')}>{t('data.field.' + key)}</span> <b>{amount([92000, 0, 65000][i])}</b>
      </div>)}
    </div></td></tr>}
  </CloseOwnerGroup>
}

export function HistorySample({ window }: Pick<ComponentProps<typeof WindowChart>, 'window'>) {
  const compact = useMedia(PHONE)
  const { fmt, fmtCompact } = useDashboard()
  return <WindowChart window={window} compact={compact} label="Assets history" field="assets"
    fmtCompact={fmtCompact} value={fmt(window.points[window.index].assets)} />
}

export function NavigationSample() {
  const { t } = useTranslation()
  const phone = useMedia(PHONE)
  const drawer = useMedia('(max-width: 1199px)')
  const [open, setOpen] = useState(false)
  const [path, setPath] = useState('/')
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  // as AppShell: the drawer closes when the preview widens to desktop, and closing it hands the focus back to its opener
  const opener = useRef<{ button: HTMLButtonElement | null; path: string } | null>(null)
  useEffect(() => onMediaChange('(min-width: 1200px)', wide => { if (wide) setOpen(false) }), [])
  useEffect(() => {
    if (open) return
    const from = opener.current
    opener.current = null
    if (!from || from.path !== path) return
    const target = from.button?.isConnected ? from.button : menuButtonRef.current
    target?.focus()
  }, [open, path])
  const openFrom = (button: HTMLButtonElement | null) => { opener.current = { button, path }; setOpen(true) }
  const routes = routesFor({ demo: false })
  const route = routes.find(r => r.path === path)
  return <div className="shell" onClickCapture={event => {
    const link = event.target instanceof Element && event.target.closest('a')
    if (!link || link.origin !== location.origin) return
    event.preventDefault()
    event.stopPropagation()
    setPath(link.pathname)
    setOpen(false)
  }}>
    <Sidebar path={path} routes={routes} open={drawer && open} onClose={() => setOpen(false)} />
    <div className="shell__main" inert={drawer && open}>
      <div className={path === '/' ? 'shell__content shell__content--overview' : 'shell__content'}>
        {route && <TitleRow title={t(route.title)} subtitle={<Freshness />}
          actions={route.section === 'dashboard' ? <CurrencySwitch /> : undefined}
          drawerOpen={drawer && open} onMenu={() => openFrom(menuButtonRef.current)} menuButtonRef={menuButtonRef} />}
      </div>
      {phone && <BottomBar path={path} routes={routes} moreOpen={open} onMore={openFrom} />}
    </div>
  </div>
}
