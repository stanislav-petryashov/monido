// The components of src/components/ui: one entry each, its states as variants. Data only (react-refresh).
import { IconAlertTriangle, IconCheck, IconHome } from '@tabler/icons-react'
import { Avatar } from '../../src/components/ui/Avatar'
import { Card } from '../../src/components/ui/Card'
import { Chip } from '../../src/components/ui/Chip'
import { Disclosure, DisclosureGroup } from '../../src/components/ui/Disclosure'
import { DisclosureChevron } from '../../src/components/ui/DisclosureChevron'
import { Link } from '../../src/components/ui/Link'
import { Loading } from '../../src/components/ui/Loading'
import { MetaList } from '../../src/components/ui/MetaList'
import { Notice } from '../../src/components/ui/Notice'
import { SHARED_MEMBER } from '../../src/domain/names'
import { OwnerAvatar } from '../../src/components/ui/OwnerAvatar'
import { FigureMeter } from '../../src/components/ui/FigureMeter'
import { DoneMark } from '../../src/components/ui/DoneMark'
import { SideSplit } from '../../src/components/ui/SideSplit'
import { ProgressTrack } from '../../src/components/ui/ProgressTrack'
import { Ring } from '../../src/components/ui/Ring'
import { SectionLabel } from '../../src/components/ui/SectionLabel'
import { PageSkeleton, Skeleton } from '../../src/components/ui/Skeleton'
import type { DesignEntry } from '../registry'
import { ShowAll } from '../../src/components/ui/ShowAll'
import { ConfirmSample, DialogSample, PasswordSample, OwnerPillsSample, PillsOrMenuSample, PillsSample, RadioMenuSample, SwitchSample, ToastSample } from '../samples'

const MEMBERS = ['Alex', 'Sam']
const ui = (file: string) => `src/components/ui/${file}`

export const UI_ENTRIES: DesignEntry[] = [
  { name: 'Card', use: 'The one surface of a block on the ground; not for menus or dialogs (they float on --raised).', kind: 'component', from: ui('Card.tsx'), owner: 'src/styles/ui-surfaces.css', variants: [
    { label: 'default', render: () => <Card><p>A block of content.</p></Card> },
    { label: 'plain', render: () => <Card plain><p>Without its padding.</p></Card> },
  ] },
  { name: 'Chip', use: 'A status only (the state of a reminder, of sign-in, a journal operation); not a tag, a filter or a count. The assessment of a goal or a health metric is coloured text, not a chip.', kind: 'component', from: ui('Chip.tsx'), owner: 'src/styles/tokens.css', variants:
    (['secondary', 'success', 'warning', 'error', 'info', 'primary'] as const).map(color => ({ label: color, render: () => <Chip color={color}>{color}</Chip> })) },
  { name: 'MetaList', use: 'Short facts about one thing (currency, type, status) parted by a gap; never join them with a middle dot.', kind: 'component', from: ui('MetaList.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'account', render: () => <MetaList items={['USD', 'Bank', 'new account']} /> },
  ] },
  { name: 'Avatar', use: 'An icon on a tinted square tile; for a person use OwnerAvatar.', kind: 'component', from: ui('Avatar.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'sm', render: () => <Avatar icon={IconHome} color="info" size="sm" /> },
    { label: 'md, a list row', render: () => <Avatar icon={IconHome} color="primary" size="md" /> },
    { label: 'md, a debt', render: () => <Avatar icon={IconHome} color="debt" size="md" /> },
    { label: 'lg, success', render: () => <Avatar icon={IconCheck} color="success" size="lg" /> },
    { label: 'sm, warning', render: () => <Avatar icon={IconAlertTriangle} color="warning" size="sm" /> },
  ] },
  { name: 'OwnerAvatar', use: 'A family member: the initial on the member tint; not for icons (Avatar).', kind: 'component', from: ui('OwnerAvatar.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'first member', render: () => <OwnerAvatar member="Alex" members={MEMBERS} /> },
    { label: 'second member', render: () => <OwnerAvatar member="Sam" members={MEMBERS} /> },
    { label: 'jointly owned', render: () => <OwnerAvatar member={SHARED_MEMBER} members={MEMBERS} /> },
    { label: 'no member', render: () => <OwnerAvatar member="" members={MEMBERS} name="No member" /> },
  ] },
  { name: 'Link', use: 'Every in-app link (client routing); give it .link-accent in text; not for an action (a button).', kind: 'component', from: ui('Link.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'accent', render: () => <Link to="/design/" className="link-accent">What changed our net worth</Link> },
  ] },
  { name: 'SectionLabel', use: 'The title of a section inside a page; not a card title (.card-hd).', kind: 'component', from: ui('SectionLabel.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'default', render: () => <SectionLabel>Assets</SectionLabel> },
  ] },
  { name: 'Notice', use: 'A short message in the flow of a page: neutral, warning, subtle or info (a fact about how something works); not a toast.', kind: 'component', from: ui('Notice.tsx'), owner: 'src/styles/tokens.css', variants:
    (['neutral', 'warning', 'subtle', 'info'] as const).map(tone => ({ label: tone, render: () => <Notice tone={tone} title="Tracking is off">Income and expenses are not recorded.</Notice> })) },
  { name: 'ViewOnlyNote', use: 'The line that tells someone without the right that a screen is view-only; draws nothing for the owner (so nothing here).', kind: 'component', from: ui('ViewOnlyNote.tsx'), owner: 'src/styles/tokens.css', variants: [] },
  { name: 'SideSplit', use: 'Inside a Card: a list with the summary that answers for it at its right, above it when narrow. One primary button at most, in the summary.', kind: 'component', from: ui('SideSplit.tsx'), owner: 'src/styles/side-split.css', variants: [
    { label: 'list and summary', render: () => <Card><SideSplit label="Summary" side={<><FigureMeter value="75%" label="filled, 3 of 4 accounts" pct={75} /><button type="button" className="btn btn--primary">Close the month</button></>}>
      <h2 className="panel-title">Accounts</h2>
      <ul className="row-list"><li className="row-list__row"><DoneMark done label="filled in" /><div className="row-list__text"><strong>Monido Bank</strong><span className="note">Alex</span></div></li></ul>
    </SideSplit></Card> },
  ] },
  { name: 'FigureMeter', use: 'The one large share of a summary with what it is a share of and a tall ProgressTrack.', kind: 'component', from: ui('FigureMeter.tsx'), owner: 'src/styles/side-split.css', variants: [
    { label: 'share', render: () => <FigureMeter value="42%" label="saved, 42 of 100" pct={42} /> },
    { label: 'with a labelled mark', render: () => <FigureMeter value="8.5%" label="saved for the goal" pct={8.5} tick={83} tickLabel="by the deadline 83%" valueText="8.5%, by the deadline 83%" /> },
  ] },
  { name: 'DoneMark', use: 'The state at the start of a row: a tick once it is filled in or counted, an empty circle until then; not a checkbox.', kind: 'component', from: ui('DoneMark.tsx'), owner: 'src/styles/side-split.css', variants: [
    { label: 'done', render: () => <DoneMark done label="filled in" /> },
    { label: 'not yet', render: () => <DoneMark done={false} label="filled in" /> },
  ] },
  { name: 'ProgressTrack', use: 'Progress towards a target as a filled track (blue fill); grey (`past`) for an amount, a tick for what it is compared with.', kind: 'component', from: ui('ProgressTrack.tsx'), owner: 'src/styles/progress-track.css', variants: [
    { label: 'compact', render: () => <ProgressTrack pct={42} label="Emergency fund" valueText="42%" /> },
    { label: 'tall, full', render: () => <ProgressTrack pct={100} label="Car" valueText="100%" size="tall" /> },
    { label: 'past, with what it is compared with', render: () => <ProgressTrack pct={64} tick={67} tone="past" label="Went out" valueText="$10,509, usually $11,328" /> },
  ] },
  { name: 'Ring', use: 'One score in a ring (financial health); not a chart of several values.', kind: 'component', from: ui('Ring.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'large', render: () => <Ring pct={72} label="Health" /> },
    { label: 'small', render: () => <Ring pct={45} size={44} label="Health" /> },
  ] },
  { name: 'SegmentedPills', use: 'A choice of one view among a few (a period); not navigation between pages.', kind: 'component', from: ui('SegmentedPills.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'default', render: () => <PillsSample /> },
    { label: 'owners', render: () => <OwnerPillsSample /> },
  ] },
  { name: 'PillsOrMenu', use: 'The switches above a page\'s first card (whose figures, which period): pills, on a phone a menu that shows the choice. Inside a card use SegmentedPills.', kind: 'component', from: ui('PillsOrMenu.tsx'), owner: 'src/styles/shell.css', variants: [
    { label: 'default', render: () => <PillsOrMenuSample /> },
  ] },
  { name: 'ShowAll', use: 'Under a truncated list: "Show all N <things>" / "Show fewer"; a section that folds is a Disclosure.', kind: 'component', from: ui('ShowAll.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'collapsed', render: () => <ShowAll expanded={false} onToggle={() => {}} controls="sample-list" label="Show all 24 months" /> },
    { label: 'expanded', render: () => <ShowAll expanded onToggle={() => {}} controls="sample-list" label="Show all 24 months" /> },
  ] },
  { name: 'Switch', use: 'Every yes/no: a setting that applies at once and a yes/no field of a form saved by its button alike; a checkbox is drawn only as the setup choice card (.setup-choice).', kind: 'component', from: ui('Switch.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'default', render: () => <SwitchSample /> },
    { label: 'disabled', render: () => <SwitchSample disabled /> },
  ] },
  { name: 'RadioMenu', use: 'A small menu of exclusive options behind a trigger; not a form select (Select).', kind: 'component', from: ui('RadioMenu.tsx'), owner: 'src/styles/shell.css', variants: [
    { label: 'default', render: () => <RadioMenuSample /> },
  ] },
  { name: 'PasswordInput', use: 'Every password field (show/hide); not a plain input.', kind: 'component', from: ui('PasswordInput.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'empty', render: () => <PasswordSample /> },
    { label: 'invalid', render: () => <PasswordSample invalid /> },
  ] },
  { name: 'Disclosure', use: 'A section that opens on demand (row) or a quiet note (inline); not an accordion of cards. look="quiet" for a list row, look="danger" for a section that deletes data.', kind: 'component', from: ui('Disclosure.tsx'), owner: 'src/styles/disclosure.css', variants: [
    { label: 'row in a group', render: () => <DisclosureGroup><Disclosure title="History" hint="12 months"><p>Rows appear here.</p></Disclosure></DisclosureGroup> },
    { label: 'plain and ruled groups', render: () => <Card>{(['plain', 'ruled'] as const).map(look => <DisclosureGroup key={look} look={look}><Disclosure title={look}><p>Rows appear here.</p></Disclosure></DisclosureGroup>)}</Card> },
    { label: 'quiet and danger', render: () => <DisclosureGroup><Disclosure look="quiet" title="A list row"><p>Its fields.</p></Disclosure><Disclosure look="danger" title="Delete data"><p>What is deleted.</p></Disclosure></DisclosureGroup> },
    { label: 'inline', render: () => <Disclosure variant="inline" title="2 earlier milestones"><p>Folded content.</p></Disclosure> },
  ] },
  { name: 'DisclosureGroup', use: 'The frame of several row Disclosures in one card; inside a card look="plain", or "ruled" with a line above the first row; shown under Disclosure.', kind: 'component', from: ui('Disclosure.tsx'), owner: 'src/styles/disclosure.css', variants: [] },
  { name: 'DisclosureChevron', use: 'The chevron of a disclosure or an expandable row; not a navigation arrow.', kind: 'component', from: ui('DisclosureChevron.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: '18 and 16', render: () => <span><DisclosureChevron /> <DisclosureChevron size={16} /></span> },
  ] },
  { name: 'Loading', use: 'The loading state: with a className, three skeleton lines in a section; without one, the page skeleton; quiet, for the screen reader only.', kind: 'component', from: ui('Loading.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'in a section', render: () => <Loading className="card card--p" /> },
    { label: 'a whole page', render: () => <Loading /> },
  ] },
  { name: 'Skeleton', use: 'A placeholder block of a known size while data loads.', kind: 'component', from: ui('Skeleton.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'line', render: () => <Skeleton width={240} /> },
  ] },
  { name: 'PageSkeleton', use: 'A dashboard page while its snapshot loads; not inside a card (Skeleton).', kind: 'component', from: ui('Skeleton.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'default', render: () => <PageSkeleton /> },
  ] },
  { name: 'Dialog', use: 'Every modal window (with useModalDialog); not a popover or a menu.', kind: 'component', from: ui('Dialog.tsx'), owner: 'src/styles/ui-surfaces.css', variants: [
    { label: 'opens on demand', render: () => <DialogSample /> },
  ] },
  { name: 'ConfirmDialog', use: 'A yes/no question before an irreversible step, through useConfirm; never built by hand.', kind: 'component', from: ui('ConfirmDialog.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'danger', render: () => <ConfirmSample tone="danger" /> },
    { label: 'warning', render: () => <ConfirmSample tone="warning" /> },
  ] },
  { name: 'Toaster', use: 'Toasts after an action, through useToast; not a notice in the page.', kind: 'component', from: ui('Toaster.tsx'), owner: 'src/styles/tokens.css', variants: [
    { label: 'success', render: () => <ToastSample tone="success" /> },
    { label: 'error', render: () => <ToastSample tone="error" /> },
  ] },
]
