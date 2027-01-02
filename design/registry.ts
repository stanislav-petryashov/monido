// The registry of every shared UI element: the catalog page draws it, the AI greps it (grep -rn "use:" design/), and
// tests/design/registry.test.tsx checks it against the code. One entry per element; `name` and `use` on one line.
import type { ReactNode } from 'react'
import { CSS_ENTRIES } from './sections/css'
import { MORE_ENTRIES } from './sections/more'
import { CANONICAL_ENTRIES, TO_MERGE_ENTRIES } from './sections/toMerge'
import { UI_ENTRIES } from './sections/ui'

export interface DesignEntry {
  /** The export (`Card`) or the CSS class (`.note`) */
  name: string
  /** When to use it, and what to use instead when not */
  use: string
  kind: 'component' | 'css' | 'pattern'
  /** A component's module */
  from?: string
  /** The stylesheet that owns its look */
  owner: string
  variants: { label: string; render: () => ReactNode }[]
  /** On a duplicate: the canonical entry it is to merge into */
  duplicateOf?: string
}

/** The component folders every export of which must have an entry or a reason in NOT_SHOWN */
export const FOLDERS = ['src/components/ui', 'src/components/cards', 'src/pages/admin/ui', 'src/components/charts', 'src/components/finance']

/** The shared stylesheets every block class of which must have an entry or a reason */
export const SHARED_CSS = [
  'src/styles/controls.css', 'src/styles/unit-select.css', 'src/styles/ui-surfaces.css', 'src/styles/record-list.css',
  'src/styles/progress-track.css', 'src/styles/disclosure.css', 'src/styles/record-charts.css', 'src/styles/record-detail.css',
]

/** The registry's source files, for the one-line check */
export const REGISTRY_FILES = ['design/sections/ui.tsx', 'design/sections/css.tsx', 'design/sections/more.tsx', 'design/sections/toMerge.tsx']

/** Exports and classes the catalog does not draw, each with the reason */
export const NOT_SHOWN: Record<string, string> = {
  SUCCESS_MS: 'a constant: how long a success toast stays',
  COMPACT_LEFT: 'the frame of the plain SVG charts',
  RIGHT: 'the frame of the plain SVG charts',
  MONTHLY_AXIS: 'the frame of the plain SVG charts',
  round1: 'a helper: an SVG coordinate to a tenth',
  labelLane: 'a helper: the lane of a chart\'s scale labels',
  distinctTickLabels: 'a helper: the scale labels of a chart',
  memberTint: 'a helper: the tint of a member, seen in OwnerAvatar',
  toneStyle: 'a helper: the inline style of a semantic tone, seen in Avatar',
  toneTextStyle: 'a helper: the text colour of a semantic tone, seen in Chip',
  useModalDialog: 'a hook: the mechanics behind Dialog',
  useTopModalDialog: 'a hook: the mechanics behind Dialog',
  usePopover: 'a hook: the mechanics behind RadioMenu and the menus',
  useDisclosure: 'a hook: the open state behind a popover',
  // src/pages/admin/ui
  PageAction: 'places the screen action in the title row through a portal; seen on every Records screen',
  PageActionSlot: 'the context PageAction renders into',
  LoadingScreen: 'a Records screen while it loads: Loading in .empty, with the disabled page action',
  DateTextInput: 'the typed part of DateInput, shown there',
  onEscape: 'a helper: Escape handling of fields',
  MAX_SEGMENTS: 'a constant: when OptionPicker turns into a Select',
  isOptionGroup: 'a helper of OptionPicker',
  revealUnreadDate: 'a helper of DateInput',
  focusInvalid: 'a helper: focus on the refused field of a form',
  datePlaceholder: 'a helper of DateInput',
  dateProblem: 'a helper of DateInput',
  holdEnter: 'a helper of DateInput',
  useDateText: 'a hook behind DateInput',
  useFieldError: 'a hook behind Field errors',
  useMaskedInput: 'a hook behind AmountInput and NumberInput',
  useRestoredCaret: 'a hook behind the masked inputs',
  // src/components/charts
  AreaChart: 'the ECharts area chart inside CapitalHistoryPanel, shown there',
  wrapChartText: 'a helper: chart label wrapping',
  textWidth: 'a helper: chart label measuring',
  fitAxisLabels: 'a helper: chart axis labels',
  core: 'the ECharts core with the app modules registered',
  buildChartTheme: 'a helper: the chart theme from the tokens',
  ensureChartTheme: 'a helper: registers the chart theme',
  useChartTheme: 'a hook: the chart theme of the current colour mode',
  escapeHtml: 'a helper: tooltip HTML escaping',
  useChartFrame: 'a hook: a chart frame size',
  // src/components/finance
  MonthRecapTable: 'the month in figures, drawn inside ClosedMonthResult',
  AccountRow: 'an account of AvailabilityPanel, shown there',
  AssessmentEditor: 'the editor of an account of AvailabilityPanel, opened from its button (the catalog refuses its write: design/noApi.ts)',
  AskAgain: 'the question about an old answer in AvailabilityPanel, shown there once one is half a year old',
  SETTLE_MS: 'a constant: how long a question that appeared by itself takes no answer',
  AvailabilitySummary: 'the summary beside the accounts of AvailabilityPanel, shown there',
  AvailabilityShares: 'where the money sits in AvailabilityPanel, shown there',
  FlowBar: 'the family flow bar of AvailabilityPanel, shown there',
  '.dialog': 'the surface of Dialog, shown there',
  '.card': 'the surface of Card, shown there',
  '.progress-track': 'the track of ProgressTrack, shown there',
  '.floating-surface': 'the surface of menus and popovers, shown under RadioMenu',
  '.warnings-list': 'a floating surface: the notices under the title row',
  '.demo-panel': 'a floating surface: the demo pill\'s panel',
  '.close-bar': 'a floating surface: the bar of Close month',
  '.num': 'a utility: tabular figures on any element',
  '.record-row': 'a row of a record list, shown under the record list pattern of its screens',
  '.progress-label': 'the caption of ProgressTrack, shown there',
  '.progress-scale': 'the room of ProgressTrack\'s tick, shown there',
  '.bar-tick': 'the tick of ProgressTrack, shown there; the bar of "How much the family can spend a month" draws it too',
  '.disclosure': 'the surface of Disclosure, shown there',
  '.disclosure-group': 'the frame of DisclosureGroup, shown there',
  '.gl-chart': 'the frame of a chart on Goals, shown with its chart',
  '.wchart': 'the frame of PeriodLine, shown there',
  '.cf-months': 'the frame of the chart of income and expenses by month, shown with its chart',
  '.cfband': 'the marks of the chart of a category opened on Income and expenses, shown with its chart',
  '.fact-list': 'the class of FactList, shown there',
  '.bar-list': 'the class of BarList, shown there',
  '.row-press': 'the press area over a whole row, seen only through the row it opens',
  '.record-top': 'the layout of a record: the figure beside its facts, shown with Accounts, Real estate and Loans',
  '.record-pair': 'the layout of a record: two cards side by side, shown with Accounts, Real estate and Loans',
  '.chart-key': 'a chart legend swatch, shown with its chart',
}

export const ENTRIES: DesignEntry[] = [...UI_ENTRIES, ...MORE_ENTRIES, ...CSS_ENTRIES, ...CANONICAL_ENTRIES, ...TO_MERGE_ENTRIES]
