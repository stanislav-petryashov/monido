# Monido Design System

The visual language is the brand blue on blue-tinted neutrals with flat surfaces: a tinted ground, white panels on it, hairlines inside them. The source of truth is `src/styles/tokens.css`; this document is a reference. Update it when you add a token, component or class.

Net worth history uses three straight 2px lines, calendar gaps, a shared React tooltip beside the point (on a phone the values stand above the plot instead) and a visually hidden accessible summary. Its 3/6/12-month presets count calendar slots inclusively; period selection, units and series belong to the History section of Overview and do not alter the global period. Money/percent axes and selected-range growth identify their actual baseline dates; no missing month becomes zero. Invalid percent bases have an explanation and an amount-mode recovery action. Keyboard arrows include missing months; the selected-month summary remains available without Canvas. Tiny nonzero changes and CAGR use localized bounds, such as <0.1% or >−0.1%, instead of rounding to zero.

The account button is quiet: a round avatar on `--track` (initials for a named account, a neutral icon for family-password access), the name and a decorative chevron, with no fill until hover or while open. Its 264px menu says who is signed in, the rights in one line ("Full access" when nothing is missing, otherwise what they can and cannot do and whom to ask) and the way out, as a row under a `--rule`. Escape and an outside click close it; the demo shows no account menu. The menu scrolls within short screens.

ThemedChart renders each builder's explicit accessible description in React so privacy changes replace old labels immediately. ECharts automatic descriptions/decals are not used. Legend and mark-line components register only in their consuming lazy charts; all charts keep the same core singleton.

## Where the design lives

- **This file** is the one source of the rules: tokens and their roles, themes, components, shared classes, screen patterns.
- **`/design/`** (local, `npm run dev`) draws every shared element with its `use:` line, from `design/registry.ts`; tests keep it complete.
- **`CLAUDE.md`** repeats the shortest rules an agent needs on every task.
- **`DESIGN.md`** (local, gitignored) describes the visual world for the impeccable skill (tokens in its frontmatter) and copies no section of this file.

Where they disagree, this file wins and the others are corrected.

## The catalog

Every shared element is drawn, with its states, on a local page: `npm run dev`, then `http://localhost:5173/design/` (with the slash), with switches for the theme, privacy mode and the language. Its tokens come with their values in the shown theme and, under each, the usage note written as the comment closing the token's line in `tokens.css` (a new token gets one). Browse entries by purpose. Each live preview runs in its own viewport at 390, 768 or 1440 CSS pixels. Each entry has a direct link (for example, `/design/#e-Switch`); the code button opens its source and lets you copy its registry context. The page draws `design/registry.ts`: one entry per element, its `use` line saying what it is for and what to use instead. Before writing an element, find it there (`grep -rn "use:" design/`); a new shared element gets its entry in the same change, which `tests/design/registry.test.tsx` checks. The duplicates section, linked when groups are open, draws each group of today's duplicates beside the canonical element it is to merge into (the same classes the ratchet below freezes).

**The ratchet.** A class named like a shared primitive (its words include empty, note, kpi, table, delta, label, link or title for a block; note, delta, empty, table or link for an element) may live only in the owner stylesheets (`tokens.css`, `controls.css`, `ui-surfaces.css`, `record-list.css`, `progress-track.css`, `disclosure.css`, `side-split.css`, `record-charts.css`, `record-detail.css`); and a native `<table>` only in the files that draw one today. `tests/styles/duplicateRatchet.test.ts` keeps today's duplicates in `FROZEN` (grouped by the canonical class they merge into) and accidental matches in `ALLOWED` (each with its reason); `tests/styles/sharedUi.test.ts` keeps the table files. A merge PR moves a group onto its canonical class, removes it from `FROZEN` and lowers the pinned count; a new look-alike fails `npm run check`.

## 1. Tokens

All tokens are in `src/styles/tokens.css`. The rules below are checked by `tests/styles/designTokens.test.ts`.

### 1.1 Color: roles

The values of every token, light and dark, are in `src/styles/tokens.css`: the `:root` block (light) and the `:root[data-theme="dark"]` block. This section gives the roles.

| Role | Tokens | Rule |
|---|---|---|
| Accent | `--primary`, `--primary-hover`, `--primary-text`; the label on a `--primary` fill is `--on-primary` | The brand blue means "here and now": see the blue rule in §1.2 |
| "Bad" | `--error`, `--error-text`, tints `-16/-24` | Only the "Critical" assessment and errors. Not expenses and not debt amounts |
| "Attention" | `--warning*` | "Needs work", warnings |
| "Good" | `--success*` | "Good" and "Excellent" (told apart by the label), a positive change |
| Neutral | `--text-1/2/3`, `--secondary` | Expenses, debts, member names, reference values |
| Chart categories | `--chart-1 … --chart-8` | Segments and series; they are not assessments |
| Asset types | `--asset-br`, `--asset-bk*` | A second broker on the Overview ring; the parts of Available money that are spoken for |

- **Text in a semantic color is only `--X-text`** (`--primary-text`, `--secondary-text`, `--success-text`, `--error-text`, `--warning-text`, `--info-text`; ≥4.5:1 on `--paper`, `--bg` and the 8/16/24% tints in both themes). The base `--X` are for backgrounds, borders, fills and icons.
- **Text levels:** `--text-1` text, `--text-2` secondary text, `--text-3` labels and the sidebar's group names (≥4.5:1). They, the rules and the field edge are alphas of `--ink-ch` (in dark a blue off-white, so text-1 is not pure white); every text level is ≥4.5:1 on `--paper`, `--bg` and `--raised`. A field's edge is `--input-border` (≥3:1 against `--paper` and `--bg`), not `--rule`.
- **A signed change** is text in ink (`.delta`; beside its period word, `.delta-pair` with `.delta-pair__label`), not a chip and not a status colour: a rise or a fall is a fact, not an assessment.
- `--error-fill` / `--error-fill-hover`: the danger button fill for white text. `--on-fill` (white in both themes) is the label on those fills and on the warning icon; `--on-primary` is painted only on a `--primary` fill (guarded).
- `--brand` (the light `--primary` in both themes) is the logo square; `LogoMark` strokes the Monido mark with `--on-fill`: an M whose middle sags into a nest (money + nido) and whose right leg rises higher than the left (growth); flat feet on the baseline like Onest's terminals, round peaks, on a continuous-corner tile. The favicon has its own heavier 16 px cut.
- `--member-1 … --member-4` colour people in the order blue, amber, plum, grey, so neighbouring members are at least 60° of hue apart (`designTokens.test.ts`); `--chart-1 … --chart-6` are blue (= `--primary`), teal, amber and three greys with a trace of the blue (the lightest/darkest ≥3:1 on `--paper`); `--chart-7` is a lighter blue (bank accounts), `--chart-8` a pale one (the ring on Overview).
- **The asset palette** (`--asset-*`): an amber for a second broker on the Overview ring, three blues for the parts of Available money that are spoken for. Accounts, Real estate and Assets carry no colour by type. A change in the owner panels is ink, rise or fall, as in the headline; an owner is the member tint of their initial (`.lane__avatar--tinted`), as in the Overview owner filter; what is held jointly takes the first two members' initials (`.lane__avatar--pair`).
- Surfaces: `--bg` the tinted ground of the page and the sidebar (a deep blue-grey in dark, not black), `--paper` tiles and cards, one tone step above it, `--track`. `--raised` is one step above `--paper`: tile hover, menus and dialogs (white in light, lifted by `--shadow-float`; one step lighter than `--paper` in dark, because a shadow barely shows on a dark ground). `--rule` is the only line: the hairline inside a tile (table rows, chart gridlines, the row rules of lists and dialogs, the ghost button's edge), raised under more contrast; `--bar` / `--bar-soft` are the past on charts (bars, the past part of a line; the comb's strokes, empty frames). `--tooltip-bg` / `--tooltip-text` are the ink of the tooltip and the toast.

### 1.2 Surfaces and shadows

**One element, one look.** Changing a shared element, or a token, changes it on every page. The look (fill, text colour, border, corner, font size, shadow) of a shared element is written once, in an owner stylesheet: `tokens.css` (cards, wells, bar tracks, buttons, chips, pills, avatars, KPI rows), `ui-surfaces.css` (what floats), `controls.css`, `record-list.css`, `progress-track.css`, `disclosure.css`, `side-split.css`, `record-charts.css`, `record-detail.css` (a record's facts as lines and amounts as bars). A page's stylesheet places and sizes the element and never repaints it. A new block that looks like one of these joins the selector group there: a card `.card, …`, a well `.avail-ed, …` (`--track`, `--r-tile`), a bar track `.re-track, …`, a float `.floating-surface, …`. A look one page needs is a named variant in the owner stylesheet (`DisclosureGroup look="plain"`, `Disclosure look="danger"`, `.empty--chart`). `tests/styles/connected.test.ts` fails on a page that repaints a shared class (it reads which ones those are from the owner stylesheets) or draws a rounded surface of its own; the few controls that exist in one place are listed there, each with its reason.

| Surface | Class or token | When |
|---|---|---|
| Card | `.card` (`Card`): `--paper` on `--bg`, `--r-card`, no border, no shadow; title 15/500 with an optional chip at the right | Every block: key numbers, statuses, insights, tables, lists, charts; the "Records" and "Settings" panels too (`.admin-panel`, `.admin-table-wrap`, `.settings-section`, `.side-list`, `.form-card`, `.disclosure-group`: `--paper`, no border); under `prefers-contrast: more` and `forced-colors: active` these surfaces, `.notice` and the month-close queue's current pill get a 1px `--rule` edge back |
| Tile | `--paper`, `--r-tile` | The sidebar's places and inner panels: a step below the card |
| Raised | `--raised` | The step above paper: tile hover, menus and dialogs (the toast is ink: `--tooltip-bg`) |
| Rule | `--rule`, 1px | The only line, and it lives in tables (row rules, chart gridlines); never a card edge |
| Float | `--shadow-float` | Only menus, dialogs, toasts and the phone drawer; nothing else has a shadow |

The blue rule: blue means "here and now".

| | |
|---|---|
| Yes | the selected tile and the selected second-floor row; the one primary button on a screen and every add button ("Add account", "Add"); the current (or selected) period on a chart: last bar, end dot, the last segment of a line, the selected month's band; the selected and the open month in the comb (its other strokes are `--bar-soft`), the open month in the ribbon; progress fills and ring segments; the main data series; an icon on its pale tile (`Avatar`) beside a row's name; the focus ring; links; the logo |
| No | bare icons, group labels, page titles, figures, deltas (ink: a sign is not an assessment), the count badge (warning tint), the past on any chart, the second and third data series (ink greys), and a second button on the same screen (it is white or quiet) |

An insight has no left stripe: severity lives in its chip. Shadows: `--shadow-float` on what floats (dialogs, menus, toasts), on `--raised` with no border (forced colours drop the shadow, so there and under more contrast a 1px `--rule` edge comes back); the phone drawer floats on `--shadow-lg`, the chart tooltip on `--shadow-md`; nothing rests on a shadow. There are no coloured (primary) shadows: the primary button, the active pill and the active sidebar item are flat.
Backgrounds: `--bg` page, `--paper` card, `--track` bar track (`--bar-soft`, translucent, for a bar on a row that can be hovered or selected), `--hover`. Buttons take the control corner (`--r-control`), 36px tall: the primary `.btn--primary` (`--primary` with `--on-primary`; `.btn__well` holds its icon, in the label's colour), the white `.btn--ghost` (`--paper` with a `--rule` hairline so it stays visible on a card, `--raised` on hover), the quiet `.btn--quiet` (no fill, `--text-2`; hover `--paper` on the ground, `--track` on a `--paper` surface through `--quiet-hover`), the outlined `.btn--danger` and the filled `.btn--danger-solid`. `--ghost-bg` is the fill of a white button (`.btn--ghost`, and of `.btn--danger`), `--paper` by default; a raised surface (a menu, a dialog, the Close-month bar) sets it to `--raised`, so the button takes that surface's fill instead of the darker card one.
The card height comes from its content: the rows of the `.rg-*` grids align to the top.

Shell (the target): the 248px sidebar stands on the `--bg` ground with no border: the logo row, a 2×4 grid of tiles for the enabled places (`Overview, Close month, Assets, Loans, Income and expenses, Goals, Financial health, Advisor`; the current tile is a `--primary` fill; one whose area has sub-pages opens them in a full-width panel under its row, tile and panel one `--primary-16` surface with the open page filled), the second floor (on the Overview what needs doing, in Settings its pages), and at the foot the account button, the Settings row, the version and the theme control. The compact 72px mode is one column of icon tiles with tooltips; it is how the menu starts below 1024px; the phone's More sheet is the same tiles, three across, Settings as the ninth, and the bottom bar stays: a `--paper` strip with no border, the current item `--primary-text` at 500. The demo panel and, on a phone, the notices hang from the title row's foot (`.title-row` is their anchor), so they land under the end cluster however the title wraps. There is no top bar. A title row takes its place: the page title (24/600) with a 14px subtitle (the data month, its age, the FX rate) and, at the right, the screen's primary action and the currency pills, then the demo pill, the notices and the privacy eye; nothing pins. One flex-wrap rule lays it out on every page, with no breakpoints and no page names: the title keeps whole words and is never shrunk below its own width, so when the line is short the action cluster and then the tools wrap to the next line (the tools stay right-aligned); the data line is a row of its own, and on a phone the action cluster goes under it. The phone drawer floats on `--shadow-lg`; windows (`.form-dialog`, `.confirm-dialog`, `.prompt-dialog`) and menus have no edge. The Overview trend draws the past in ink (`.trend__plot`, `--text-2`), the last segment over it in blue (`.trend__plot--now`, `--primary`) and marks the last point with a dot (`.trend__dot`, `--primary`, HTML so the stretched plot does not turn it into an ellipse); its gridlines are `--rule` and may carry a caption of its window (`.trend__caption`); the open-month notice is a one-line `.notice` (`Notice`): a `--paper` card with a bold lead-in (`.notice__title`), the sentence (`.notice__text`) and the action at the right, no stripe. The Overview trend's y labels have their own lane (`.trend__y-lane` sizes the column to the widest label). The `.pills` track is `--track`; hover on an item is a `--rule` edge and `--text-1`, because `--hover` is almost the same colour as `--track`.

### 1.3 Typography

The font is Onest. The shared scale includes compact task-form help and headings; weights are 400, 500 and 600:

| Token | px | Where |
|---|---|---|
| `--fs-meta` | 12 | axes and meta lines (the period, the source under a value) |
| `--fs-help` | 13 | task-form supporting text, 20px line height |
| `--fs-section` | 16 | compact task-form group headings, 600 weight and 24px line height |
| `--fs-sm` | 14 | labels, tables, chips |
| `--fs-md` | 15 | text, card title (`.card-hd`, 500) |
| `--fs-field` | 16 | text in fields only (`.admin-input`, `.admin-select`): below 16px iOS zooms into a focused field |
| `--fs-lg` | 18 | section title (`.section-label`, 600) |
| `--fs-xl` | 24 | KPI value (`-0.01em`), page title (600) |
| `--fs-2xl` | 36 | the page's main number |

Weights: 400 body text, 500 labels, buttons and card titles, 600 page and section titles. Figures are 400 everywhere: the main number (`.hl__value`, one per page: never broken across lines, a scrolling region when wider than its column; the one exception is a flow chart's node shares, `.cf-flow__big`, where each spending group carries its share in large type because the picture is read by comparing them), KPI and comparison values (`.stat__value`, `.status-compact__value`), changes (`.delta`) and value lists (`.financial-values dd`); size, not weight, makes a number the main one. Tabular digits are only the `.num` class, table cells (`.td-num`), amount fields (`.admin-input--num`), the trend's axis labels (`.trend__y`, so the lane does not jitter) and the demo countdown (`.demo-pill`, so the pill keeps its width as the seconds tick): Onest's proportional "1" is narrow, and tabular figures would open gaps in a large figure like "$1,146,244" (measured: 142px proportional vs 171px tabular at 32px). So a figure of 24px and up that stands alone is proportional even inside `.num`: one rule in `tokens.css` lists those classes, and a new large figure joins it.
Numbers in the interface go through `fmtNum` / `fmtPct` / `fmtMonths`, and an amount in a record's own currency through `useMoney` (`src/lib/privacy.ts`; Interface conventions, rule 20), a bare number of money without a currency through `fmtMoney` (`src/lib/formatters.ts`): the decimal separator of the current language, a typographic minus, `—` instead of a missing value.

Chart metadata uses the 12px role and grows with root text size. SVG frames measure their container in text-sized units, without a height cap; narrow charts reduce tick density and move long captions below the plot. Canvas axes, legends and tooltips resolve their rem roles to pixels. While Onest loads, Canvas uses an explicit system font; switching to Onest also refreshes cached text measurements.

At enlarged text sizes, navigation, controls, cards and record panels reflow to keep labels and amounts readable. Account calendars divide into two six-month sections when needed, preserving every cell. Financial fields use `--fs-field`; long instructions have a 72ch measure and 1.55 line height.

Money on the dashboard goes only through `DashboardContext`'s `fmt`: privacy mode masks it (`•••`). Prompts for Claude use `fmtPlain`, which keeps the real amounts; when privacy is on the prompt dialog requires an explicit reveal before building or displaying them.

Touch pointers use44px minimum actions; multiline button labels grow beyond that minimum. Dense month/account tracks scroll locally, preserve their original bar geometry and keep the selected month visible. In narrow workspaces list amounts move below names; long isolated amounts remain complete in keyboard-focusable horizontal scroll regions. Safe-area insets extend shell padding and the bottom bar while preserving zero-inset spacing. Form option widths follow their labels in narrow dialog containers.

### 1.4 Spacing and radii

The scale: `--sp-05` 4, `--sp-1` 8, `--sp-15` 12, `--sp-2` 16, `--sp-3` 24, `--sp-4` 32, `--sp-6` 48. The card's inner padding is `--card-pad` (24px, 16px on a phone).
Raw px in `padding`, `margin`, `gap` are forbidden (except `0` and `1px`).

Rhythm: 4–12px inside a card, 16px between the cards of a group, 48px between sections.

Record details are inline-size containers. Their four-column KPI strip becomes two columns at46rem of panel width and one at25rem; these thresholds refer to the panel, not the window. The equity composition bar moves below its figures when the panel narrows. Loan early payments, the payment schedule and property valuations scroll horizontally inside a positioned `.admin-table-scroll` region; their portaled row menus remain outside clipping. Settings use `--card-pad`, and the inflation fields wrap according to available width.

Long goal statuses and the Advisor connection action wrap instead of widening the page. Goal rings reflow with a104px minimum column. Confirmation dialogs retain16px viewport insets and scroll internally on short screens; the Claude question window also allows outer scrolling when enlarged text exceeds its inner panel.

Projection tooltips are confined, width-bounded and wrap their rows.


Radii: `--r-control` 10px (fields), `--r-tile` 14px (tiles, inner panels), `--r-card` 16px (cards, menus), `--r-dialog` 16px (dialogs: as round as a card), `--r-pill` 999px (fully round: chips, the `.pills` well and its items, the demo's countdown pill), `--r-mark` 4px (small marks: the chart keys' swatches).

## 2. Themes

`<html data-theme="light|dark">`. The theme is a per-device choice System / Light / Dark. `ThemeChoice` sets it: a radio group of three icons (monitor, sun, moon) on the `.pills` look at the foot of the sidebar, on one row with the short version. Each icon is named by `title` and `aria-label`, and the keyboard follows the radio pattern. The compact rail stacks the same icons; on a phone they are 44px targets in the drawer that More opens; the demo uses the same control. The setup screen has no sidebar and a one-row phone header, so it keeps `ThemeToggle`, a sun/moon `.icon-btn` through the same `setMode`: one click goes to the theme not on screen (from System, the opposite of the device's), then Light ↔ Dark; its icon and accessible name are the theme it gives. The way back to System is `ThemeChoice`, in the sidebar after setup. System is the default and follows `prefers-color-scheme` live; the choice is kept in `localStorage` under `ff-theme` (a blocked storage means System). A blocking script `public/theme-init.js` (an external file: the CSP forbids inline scripts) reads the same key and sets the attribute and `color-scheme` before the first paint; after that `ThemeProvider` (`src/lib/ThemeContext.tsx`) applies the choice and, in System, follows the device. Components do not know about the theme: the dark theme overrides only the tokens of §1.1–1.2.

Charts: `useChartTheme()` registers the ECharts theme `vuexy-light`/`vuexy-dark` from the tokens and returns its name; pass it as `theme` and `key`. The chart rules in the theme (`buildChartTheme`): the gridlines are the `--rule` of the tables, four of them (`splitNumber: 4`), no axis lines or ticks, labels `--text-3`; bars are square at the foot with a 2px radius at the top; pie segments are parted by a 3px `--paper` edge; legend swatches are rectangles; the series palette is `--chart-1…6`. `AreaChart` on Assets names its two lines (1.5px: what there is `--text-2`, the debts `--chart-3`) and net worth, the `--primary-8` fill between them, at their right ends: no legend, no tooltip, and the axis without units because the labels carry them. The Income and expenses band chart (`BandChart`) is plain SVG on the same rules: income and expenses in ink, blue only on the period, the selected points and the period's bars.

Goals (`src/pages/goals/`, plain SVG through `useChartFrame`): one goal at three paces. The pace as now is the main series, `--primary` 2.8px and on top; faster is `--success` only when it makes the deadline, else ink (`--chart-4`); slower is dashed `--chart-6`. Each line ends in a dot at the target with its month above (labels that would touch go one above another); the deadline is a dashed `--text-3` line. The rows under the chart repeat the line's sample, and carry the assessment: `--success-text` for a deadline made, `--warning-text` for one missed, never on a figure.

## 3. Components

| Component | API | Notes |
|---|---|---|
| `Card` | `{ className?, children }` | the one surface: `--paper`, no border, no shadow |
| `Chip` | `{ children, color?: SemanticColor }` | a 16% tinted background, `--X-text` text (`toneTextStyle`); for status only |
| `Avatar` | `{ icon, color, size: 'sm' \| 'md' \| 'lg' }` | 30/40/72px; `md` is the tile at the start of a `.row-list` row (`color="debt"` for a loan among assets); `lg` is for the confirmation dialog (`sm` has no reader since the toast's dot replaced its icon) |
| Buttons | `.btn` + a variant | `--r-control`, 36px: `.btn--primary` (blue fill; `.btn__well` holds its icon in the label's colour), `.btn--ghost` (`--ghost-bg` with a `--rule` hairline), `.btn--quiet` (no fill, `--text-2`, hover `--quiet-hover`; `.btn--flush` under a text or a table, so that its words start where the text does), `.btn--danger` (outlined) and `.btn--danger-solid` |
| `Notice` | `{ as?, children, tone?, title? }` | `.notice`: a one-line `--paper` card, a bold lead-in (`.notice__title`), the sentence (`.notice__text`) and the action at the right, no stripe; with `tone` lines of text in the flow, no plate: `neutral`, `warning`, `subtle` or `info` (a fact about how something works, `--info-text`) |
| `Switch` | `{ checked, label, disabled?, onChange }` | `<button role="switch">`, a 44×44 tap area; on is `--primary`, off is `--track`; `label` is the accessible name; every yes/no is a `Switch`, in a setting that applies at once and in a form saved by its button alike (the owner's choice, 2026-12-07); a checkbox is drawn only as the setup choice card `.setup-choice` |
| `Ring` | `{ pct, segments?, size?, label }` | `.ring` (`.ring__track`, `.ring__fill`, `.ring__center`, sizes `.ring--104`/`.ring--44`): an SVG `role="img"` named by `label`: `segments` arcs (40 at size 104, 12 at 44) on `--track` with a 4px gap, the first `ceil(pct / 100 × segments)` filled in `--primary`; `size` 104 (stroke 12, the figure 22px) or 44 (stroke 6, 16px); the figure in the centre is `fmtPct(pct)`, weight 400, `--text-1`, tabular |
| `SegmentedPills` | `{ items, active, onSelect, ariaLabel, label? }` | the track is `--track`; the active one is the surface colour (`--paper`, `--text-1`, a 1px `--rule` border), no shadow |
| `PillsOrMenu` | `{ items, active, onSelect, ariaLabel, text, label? }` | the switches above a page's first card (`.filter-row`): `SegmentedPills`, on a phone a `RadioMenu` whose button shows the choice |
| `CopyPromptButton` (`src/modules/claude-prompts/`) | `{ metric: MetricKey, label? }` | "Ask Claude", a white `.btn--ghost` with ✨ (`.btn--primary` with its own words if `label` is set); opens `PromptPreviewDialog`; disabled until the snapshot is loaded |
| `PromptPreviewDialog` (`src/modules/claude-prompts/`) | `{ title, blocks: PromptBlock[] \| null, onClose, gated?, sessionId?, onReveal? }` | a modal `<dialog>` in a portal: a gated state offers Show amounts before building hidden content; otherwise the question blocks (the metric and the question are highlighted) are frozen for the session and "Copy" copies exactly the text shown |
| `NotifyProvider` | `{ children }` | in `App.tsx` above `AppShell`; provides `useToast()` and `useConfirm()` (`src/lib/notifyState.ts`) |
| `Toaster` | `{ toasts: ToastItem[], onDismiss, host? }` | `host`: the open modal `<dialog>` to render into, else body (NotifyProvider passes the topmost one, so a toast stays clickable above the backdrop; the stack's wrapper is moved, not re-rendered); a stack at the top right (≤640px full width) inside a `role="region"` landmark labelled `common.notifications`: an ink card (`--tooltip-bg` / `--tooltip-text`, `--r-card`, `--shadow-float`, no border; its text, links and ✕ take the ink's colours, never `--text-*`) with a blue dot (`.toast__dot`, `--error` for an error); a plain success disappears after 4 s (paused on hover and focus), a success with links stays until ✕ or a followed link (no focus is moved when it appears); it is announced through a persistent live region `role="status"` (`.sr-only`); an error is `role="alert"` on the card, until ✕; at most 3 |
| Menus | `usePopover` | `.user-menu__panel`, `.radio-menu__list`, `.row-menu__list`, `.warnings-list`, `.demo-panel`, `.explain__panel`, `.currency-combo__list`: `--raised`, `--shadow-float`, `--r-card`, no border |
| Empty state | `.empty` | one class: the base inside a table, a list or a panel (centred `--text-2`, `--fs-sm`); `.empty--tile` alone in a card (a dashed 1px `--bar-soft` frame, `--r-tile`, one line at 500, the action as a link after it); `.empty--block` a section's first screen (`.empty__title`, text, `.empty__acts`); no illustration, no page-specific empty class |
| `ConfirmDialog` | `{ options: ConfirmOptions, onAnswer }` | a centered modal `<dialog>` (`--raised`, `--shadow-float`, no border): `Avatar lg` in a circle, the question, an explanation, "Cancel" (focused) and then the action; `danger` is a trash can and `.btn--danger-solid`, `warning` is an arrow and `.btn--primary` |
| `FormDialog` | `{ title, description?, submitLabel, onSubmit, onCancel, busy?, children }` | a form in a modal `<dialog>` (`.form-dialog`, 560px, `--raised`, `--r-dialog`, `--shadow-float`, no border): the title `--fs-lg`/600, an optional description in `--text-2`, the fields, `.form-actions` with "Cancel" then the primary. It is a `<form>` (Enter submits), the first field is focused; Cancel, Escape and the backdrop call `onCancel`, after "Discard unsaved changes?" when a field differs from its value at the first touch (its own guard, or the owner's `beforeCancel`); it closes only when `onSubmit` resolves `true`, otherwise it stays open with what was typed. Used for a new account, loan, property, goal, category and other source (an early payment is a row of its table) |
| `MetricExplainer` | `{ metric, facts, notes? }` | an ⓘ button (`.explain__btn`, 32px) at the end of a card title (`.card-hd--row`) that opens the raised «How it is calculated» panel (`.explain__panel`, the warnings-list layer; full width at ≤640px): the meaning, the formula, the facts as a `<dl>`, the notes and `metrics.<key>.caveat`; the mechanics are `useDisclosure`, amounts go through the privacy-aware `fmt` |
| `KpiCell` | `{ label, value, delta?, current? }` | one `li.kpi` of the Overview's `ul.kpis` (four across, two on a phone): the label (`--text-2`, 14), the number (`--fs-xl`, weight 400, `.num`) and a 12px line under it (`.kpi__meta`); a 2px `--rule` on top, `--primary` on the `current` figure |
| `RecordKpis` | `{ label?, cells: { key, label, value, meta, tone?, bad? }[] }` | a row of facts, `dl.kpis.kpis--facts` (a record, a goal's head): the same cell, one 1px `--rule` over the row and hairlines between the cells, four across (`.kpis--three` for three), two below 1100px; `tone` (`ok`, `late`) colours the line under a value, `bad` the value |
| `MoneyFlow` (`src/pages/cashflow/`) | `{ flow, fmt }` | the money of a period in plain SVG: sources, one bar, uses; a band as thick as its amount, saved `--primary`, the other uses its paler mixes, sources `--bar`, taken from savings `--warning`, without a category `--chart-6`; names in ink, never on a band; half of it on a phone |
| `MonthLines` (`src/pages/cashflow/`) | `{ months, onPick, fmt, fmtCompact }` | income `--primary` and expenses `--chart-6` by month from zero, a dot on the period's last month, a legend under it; each month is a button named by its three figures |
| Available money's flow bar | `.avail-flow__bar`, `.avail-part--*` | one 44px bar of five parts: not available at once is the hatch (`repeating-linear-gradient(135deg, var(--bar-soft) 0 6px, var(--hover) 6px 12px)`: ink, not a colour, money that exists but cannot be spent), cushion / goals / commitments the bank blues `--asset-bk` / `-2` / `-3`, free (or "Not set aside") the `--primary` (the here-and-now); privacy mode does not draw it |
| `StatusCard` | `{ label, term?, meaning?, value, zone, thresholds, inverse, unit, ungraded?, advice?, promptKey?, id?, target?, rows?, link?, note? }` | a health metric's row: `ZoneScale`, the value and its assessment; pressed, `ZoneBar` with thresholds and advice; `id` is the address anchor and `target` outlines and focuses the card the address names; `rows` the same metric over other windows, `link` the page that owns it, `note` why a value is missing, `ungraded` the words in place of a zone for a known value without a grade (no passive income yet; the scale is left out); `value` is text or text with a quieter unit part (`.status__unit`, `--text-2`: "0.9 mo *of income*", one `units.monthsOfIncome` key through `<Trans>`), so the value keeps one line |
| `WarningsBanner` | `{ warnings }` | `.alert.alert--warning`; only remarks that distort the totals. The same colours as a one-line callout (`.alert--callout`, the icon beside the text) |
| `WarningsMenu` | `{ warnings, notices? }` | an icon with a counter in the title row and the list of the other remarks; `notices` (`{ key, content }`, the update) come first, and with one the button is named "Notices: N" instead of "Data warnings: N" |
| `TitleRow` | `{ title, subtitle?, primary?, actions? }` | `h1#page-title` is the focus target on navigation; `.title-row__end` holds the demo pill, the notices, the eye, the currency pills and, last, the primary action; on a phone the currency is a menu beside the eye |

Hooks: `useToast()` → `{ success(title, text?, links?), error(title, error?) }`: `links` is a list of `{ label, to }` shown under the text as `link-accent` links (`.toast__links`); following one closes the toast; the live region reads their labels. The error text goes through `errorText()` (without "Error: ", ≤300 characters). `useConfirm()` → `confirm({ title, text?, confirmLabel, tone: 'danger' | 'warning' }): Promise<boolean>`; "Cancel", Escape, the backdrop and a new question on top all give `false`. Focus after the answer: "yes" goes to `#page-title` (the button that asked usually disappears), "no" goes back to the button, or to `#page-title` if it is gone; the page does not scroll. Outside `NotifyProvider` both hooks throw.

## 4. CSS classes

- `tokens.css`: `.card`, `.card--p`, `.delta`, `.card-hd`, `.section-label`, `.chip`, `.avatar`, `.pills` (an `--r-tile` `--track` well, the selected item on `--paper`), `.pills__item`, `.prompt-dialog*`, `.prompt-block*`, `.btn`/`.btn--primary`/`.btn__well`/`.btn--ghost`/`.btn--quiet`/`.btn--flush`/`.btn--danger-solid`, `.notice*`, `.ring*`, `.trend*`, `.toaster`, `.toast*` (`.toast__dot`), `.sr-only`, `.confirm-dialog*`, `.alert*`, `.skeleton`, `.page-enter`, `.num`, `.page-loading`, `.page-error`, `.link-accent`, `.link-button` (a text button in the link colour: the only link-styled button), `.link-quiet` (a link in the surrounding ink, quietly underlined, where the words are not about navigation), `.page-table` (the one reading table: on a dashboard page, a goal or a record; cells `.num`, `.name`; a page adds layout hooks such as `.re-vals` or `.gl-shares` beside it, never its own table look), `.note`, `.empty`, `.card-total*`, `.stat*`, `.figure-label` (the words above a figure: KpiCell, RecordKpis, the main numbers)/`.hl__value`/`.hl__deltas` (the main number), `.note` (a caption: a fact under a value, the period, the source; `--text-3`) with `.note--help` (text to read: a screen intro, what a form or a choice does, what to do next; `--text-2`, line height 1.6, at most 72ch) and `.note--error`. These two roles are the only secondary text: a page adds no note class of its own and does not repaint `.note` in its context (only places it), and a framed message is `Notice`. The space above a note comes from what precedes it (`* + .note`), so a note that opens its block starts flush, spacing `.mb-2`/`.mt-2`, grids `.rg-halves` (`--stretch`: one height per row).
- `shell.css`: `.shell`, `.sidebar*` (`.sidebar__meta`: the row under the menu with the short version `.sidebar__version` and the theme), `.title-row*` (at ≤640px `.title-row__end` wraps under the title), `.sidebar__account` (the account button at the foot, its `.user-menu__panel` opens upward), `.icon-btn` (40px, 44px on a touchscreen; also the setup screen's sun/moon), `.radio-menu*`, `.theme-choice*` (System / Light / Dark icons on `.pills`), `.currency-switch*` (the "Show in:" pills), `.shell__content`, `.page-action-slot` (the Records screen's action row under the title).
- `admin.css`: the "Records" and "Settings" screens, with tables (`.admin-table*`, `.td-num`, `.td-name`, `.td-muted`, `.td-actions`), fields and forms (`.select`, `.input-unit*`, `.input-btn`, `.month-chips`, `.field__check`, `.form-grid--inflation`, `.admin-input`, `.admin-select`, `.option-picker*`, `.currency-combo*` (the currency field with its list of matches), `.close-check` (Close month's warning under a balance), `.reminder-zone*` (the time zone field), `.field*`, `.form-grid`, `.form-stack`, `.form-actions` (`--fields`, `--start`), `.form-dialog*`, `.form-card*`), "list and detail" (`.admin-split`, `.side-list`, `.side-list__item`, `.admin-panel*`, `.prop-list*`), the row menu (`.row-menu*`), tags (`.tag*`, `.tag-list`), `.admin-toolbar*`, `.admin-chart` (a record's chart), `.switch-field`, `.spending-line` (a line of the month totals window) and `.spending-table` (the Breakdown by category tables; `--3` is a table of three cells, whose menu spans three rows on a phone), the variant `.btn--danger`, `.danger-zone`.
- `setup.css`: the four-step wizard and its reopened Settings view; independent step navigation, mobile progress, inset fields and a non-sticky `.setup-bar`.
- `src/modules/advisor/advisor.css`: the Advisor page and the consent screen, loaded with those two lazy pages only: `.advisor-*`, `.ask-*`, `.consent*`.

### The "Records" and "Settings" screens

The same system as on the dashboard: borderless `--paper` surfaces, no shadow.

- **Screen header**: the title and one action on the right. Every button that adds a record is named "Add …" in words and is `.btn--primary`, wherever it stands: in the header ("Add account"), under a table, beside a field ("Add") or in an empty state; the one exception is a button inside an open form that adds another row to it ("Add income line"): it is `.btn--ghost`, and the header's add button and Save stay blue; it carries no plus sign and no plus icon; the only "+" is the suggested-account chip, whose text is the record's name. Besides them the blue `.btn--primary` fill is for the screen's one commit ("Close {{month}}", "Save"); the other buttons on the screen are `.btn--ghost`, deletion is `.btn--danger` (disabled, it takes the common `.btn:disabled` look). A selected record row (`.side-list__item.record-row`, `.gl-row`) is a `--primary-16` tint with its text unchanged, with no bar.
- **Table** (`.admin-table`, `.page-table`): a `--fs-meta`/500 `--text-3` sentence-case header with no fill, no band and no rule under it; rows split by a 1px `--rule` (none under the last), no zebra; numbers on the right in tabular figures (`.td-num`, `.num`) and a neutral color. The loan schedule keeps its table header visible on scroll. Close month keeps the owner header visible within each group. Row actions are a "···" menu: drawn over the page (not clipped by the table's scroll), it opens upward near the bottom edge of the window; the arrows move between items, Escape and Tab close the menu and return focus to the button.
- **Form**: one control height per row. A `Field` is a 58px box with its label inside; a control outside a `Field` is 40px, and a `.btn` 36px in a form or dialog (one button size, no small variant), 32px inside `.admin-table` and 44px on a touchscreen; an enabled input, select or textarea uses white `--raised` in the light theme and the card surface `--paper` in the dark theme, never the grey `--track` fill, with a 1px `--input-border` edge (at least 3:1 against adjacent surfaces), `--r-control` corners, `--sp-15` side padding, 16px text (numbers tabular: left-aligned under the label in a `Field`, right-aligned in a table); a button in a row beside a field (`.form-actions--fields`, `.tag-list__add`, `.currency-combo__row`) is 40px like it; tags are 32px, their add field and "Add" 40px on a line under them. The label is a real `<label>` inside the box (`.field--inset`): `--fs-meta` `--text-2` at the top once the field has the focus or a value; while a text input is empty and not focused it rests in the value's place at the value's size (`:placeholder-shown`, so every input in a `Field` carries a placeholder, a blank one by default; a date's format sample shows only once the label is up; no motion under `prefers-reduced-motion`). A dropdown's and a textarea's label stays at the top. The label of a group of segments stays above the group (`--fs-sm`/500 `--text-2`, `--sp-1` above), or is left to a screen reader alone (`hideLabel`) when the options explain themselves (a loan's type; an account's owner, currency and type); such a group is 58px tall like the fields beside it. An input with a `<datalist>` shows no browser arrow: the suggestions open on typing and on ArrowDown. The hint and the error stay under the box; fields are `--sp-15` to `--sp-2` apart. Every `<input>`/`<select>`/`<textarea>` carries a class: the reset leaves a bare one without border or background (`designTokens.test.ts` checks it). In focus the field keeps its resting fill and gains a 2px `--primary` ring at its edge, without a shadow; `aria-invalid` is a 2px `--error` ring; under `prefers-contrast: more` and `forced-colors: active` the field retains its edge. Which control to use:
  - a dropdown: `Select` (`.select`); a short choice (up to four options) in a form: `OptionPicker`, which turns into a `Select` by itself past four (the family currencies), so a form never writes a `Select` for a fixed short list, with one exception: the unit of a number (a currency, years / months) is a `UnitSelect` inside the number's own box, behind a thin divider (`unitSelect` of `NumberInput` / `AmountInput`, `.input-compound`: the wrapper owns the edge, the focus ring and the error ring; the dropdown has its own accessible name); a `Select` stays where the choice sits in a table or line row, has an empty "not chosen" option, stands beside an inset field (its caption inside the frame, which a button row cannot match), or its labels are sentences (the sign-in method);
  - a table to type into: `EntryTable` (`.admin-table` in its scroll wrapper, with an accessible name); a new table is never a bare `<table>` (`tests/styles/sharedUi.test.ts`), a page adds only a layout hook;
  - an amount: `AmountInput` (a `NumberInput` read by `parseAmount`, not `type="number"`; it repeats an amount from 10 000 in short under the field, "12.5M ₽", not in privacy mode); `signed` keeps a minus and adds the ± button on a touchscreen (`.input-btn`, the same square as the date's calendar button); Close month's amount is a `NumberInput`;
  - a date: `DateInput`; a goal's month: `MonthInput` ("In N years" chips, `.month-chips`); a loan term: `TermInput` (a number with a years / months `UnitSelect`) in the loan form;
  - a fixed unit (`%`, `mo`, a currency code that is not chosen here): `Field`'s `unit` (`.input-unit`; the accessible name becomes "Rate (%)"); an example or where a value comes from: `Field`'s `hint` under the field, not a placeholder;
  - an error: words under the field (`useFieldError`, or `Field`'s `error`), not the red ring alone, and never a notification: a save the form refuses moves the focus to the field that says why (`focusInvalid`), and a toast is left for what no field owns (a failed request, a conflict with another device); a check that never blocks the save: `.field__check` in `--warning-text`; an action inside a hint ("Make it 12%", "Use the formula"): a `.link-button`.
  
  Actions: "Cancel" first and the primary last; only a form's commit actions are right-aligned (`.form-actions`), a row of fields (`--fields`) and other button groups (`--start`) stay on the left; a disabled action says why. How the fields behave (masking, the caret, the keypad, the calendar button) is in the components of `src/pages/admin/ui/`; their sizes, the loan grid and the scroll padding under the sticky table header are in `src/styles/admin.css`.
- **Selected list item**: a `--primary-16` tint, its text unchanged, no bar.
- **Payment schedule**: the current row is `--primary-8` and semibold, past ones are `--text-3`, an early payment has an icon before the amount.
- **Chip**: a status only, such as "you" in the users list or whether a password is set. A loan has no "Active" chip: only a closed loan gets a «Closed» tag in its head.
- **Separators**: no middle dot between parts of a text. In a sentence use a comma, a colon or brackets; short facts about one thing side by side (owner, type, currency) go through `MetaList`, parted by spacing. `tests/i18n/punctuation.test.ts` rejects `·` between parts in the locales and in `src/` and `design/`.
- **Touchscreen** (`@media (pointer: coarse)`): icon buttons ("···", the tag "×", ✨) and every `.btn` grow to 44px, and so do the fields, also inside tables and toolbars.
- **System settings**: `prefers-contrast: more` darkens `--text-2`, `--text-3` and `--input-border` and raises `--rule`, `--bar` and `--bar-soft` (the pressed pill is a `--paper` fill framed by the raised `--rule`); `forced-colors: active` (Windows high contrast) gives the selected and current items a `Highlight` fill or frame and raised cards a frame, a `.link-button` the `LinkText` color, and lets the data bars keep their colours; `::placeholder` is `--text-3`, and in an admin field (`.admin-input`) `--text-2`, to keep the empty-field example readable on the field surface.
- **Danger zone** (`DangerZone`, the last block of "Backup"): set apart from the blocks above by `--sp-6` and titled in `--error-text` with no plate: the heading, a `.note` saying what is deleted and what is kept, and the irreversible action (`.btn--danger-solid`); the database copy is the page's own button above it. The block is a region named by its heading. The action opens a `confirm-dialog` that offers "Download database copy" (`.btn--ghost`) again above the confirmation field; its action stays disabled until the field holds exactly the locale's confirmation word (`data.danger.word`) and while a download runs; the focus starts in that field, Enter with any other text does nothing. Hidden in the demo.
- **Settings row** (`SettingsSection`, `.settings-section*`; every Settings tab): a label column (`--fs-md`/600 title, `--text-2` `--fs-sm` description) and a panel column, grid `minmax(220px, 1fr) 2fr`, one column up to 900px; rows are split by a `--rule` hairline with `--sp-4` above and below.
- **Card rows**: `.rg-halves` aligns to the top. A card is as tall as its content, with no stretched blank band. Only a row of two cards of very different content (Net worth: allocation next to the account list) opts in with `.rg-halves--stretch`, so both cards take the taller one's height. Financial health is one card of rows; see “Financial health” below.
- **List with its summary** (`SideSplit`, `side-split.css`): inside one card, the list, a hairline and a 280px column with the answer (one figure or one `FigureMeter`), what to do next and at most one primary button; it stays in view while the list scrolls. Up to 1200px the summary stands above the list. Rows that are filled in or counted start with `DoneMark`.
- **Close month** is one accounts card, grouped by owner, with the summary beside it past a hairline (`.side-split`, from 1360px; narrower, the share stands above the accounts and the rest is the floating bar). Each group keeps the avatar and name above rows aligned on one grid. A row starts with its state: an empty circle, or a check once filled in. The caption below an account name shows the previous period’s ending date and balance in the account currency. The current balance is the primary field. When the family tracks cash flow, the adjacent control expands the three amounts and their help. Text labels, signs and account currencies accompany the amounts, not color. Under the accounts, "Does June add up?" and the loan payments stand side by side.
- **Close month actions.** “No changes” carries the previous balance into an untouched account with no activity. The user can undo this while the copied values remain intact. “Fill blanks with zeros” applies only to missing flows. Category allocations, investment transfers and loan payments keep their own controls. The summary holds the share filled in, the accounts left (six by name, two in the bar), the change since last month, save status and the close button. The month stands in the page title, with "Reopen" in the title row.
- **Setup wizard**: four steps (Start, Data, Account owners, Currencies). Follow the geometry and content rules in “Wizard and date preferences” below. The action bar stays in document flow; disabled actions retain an accessible explanation.
- **Disabled button**: a `--track` fill with the `--text-3` label (≈6:1 light, ≈5.6:1 dark), not a faded fill.
- **Loading**: the primary action is in the header right away, disabled (`LoadingScreen`), and becomes enabled when the screen has loaded.

## 5. Rules

1. Hex and `rgb()/rgba()` only in `tokens.css` (and in `src/lib/chartColors.ts` for canvas), and in the static logo files `public/favicon.svg` and `docs/assets/logo.svg`, which cannot read tokens (`#2B5F7A` is `--brand`, `#fff` is `--on-fill`); the browser colours of `public/manifest.webmanifest` and the `theme-color` metas of `index.html` are the `--bg` of each theme (`tests/config/pwa.test.ts` keeps them equal). The in-app mark, `LogoMark`, uses the tokens.
2. Red and green are an assessment, not the sign of an amount. The brand blue is the commit action and the data. Debts are the muted rose `--debt` where a chart sets them against assets (the ring on Overview), never `--error`.
3. Font sizes are only `--fs-*`; spacing `--sp-*`; radii `--r-*`; weights 400/500/600.
4. A new token goes in `:root`; if it depends on the theme, also in `:root[data-theme="dark"]`. Then add a line to this document.
5. Icons are Tabler; from a prop, through `createElement`.
6. The scales, the color roles in tables, contrast and the ban on raw px are guarded by `tests/styles/designTokens.test.ts`. The rules about the chip and `.delta` still rely on review.

## Responsive records and secondary details

Account identifiers are compact monochrome icons (24–32px); names, owners and balances carry the information. Do not stretch decorative account artwork across a card. Records use a 280px list beside details above 900px; at narrower widths the list and detail are separate views. The back button runs the existing unsaved-edit check, restores the list scroll position and returns focus to the triggering item, or a surviving list item after deletion. Deep-linked records open directly.

Everything that folds is `Disclosure`, and `tests/components/disclosureGuard.test.ts` keeps it so; the browser's triangle is gone from the reset. It has two forms, both with the one `DisclosureChevron`:

- **Row**, the default, for secondary analysis and long instructions: the title, an optional hint on the right and the chevron at the far right, 56px tall and clickable as a whole, in a `DisclosureGroup`, one card around neighbouring rows. It mounts content on first expansion and retains it when collapsed, preserving drafts and controls (`eager` mounts at once); that first opening is instant, and the height moves on later ones where the browser can. An incoming section anchor opens it. Inside a row, `QuestionAnswer` replaces `QuestionPanel`: the row is the frame and already says the question. The group has no `overflow`, so a `MetricExplainer` inside is not cut.
- **Inline** (`variant="inline"`) for a short note: a quiet label with a small chevron right after it, 32px tall (44px on touch), its content always in the document.

A hint says only what the screen says nowhere else and what does not depend on the fields inside the row. A figure in the page's headline is not a hint, and neither is a chart's period; a row with nothing of the kind has no hint. Amounts in it go through `fmt`, so privacy masks them. Keep summary figures and primary actions outside a row.

Four places keep their own `<details>` with the shared chevron: `WarningsBanner`; `StatusCard`, whose summary is the zone, value and assessment with thresholds and advice inside; the setup `Stepper`; `SignInStep`, which refuses to close while the switch runs.

Goal records become labeled rows on phones, retaining sorting and select-all controls. Category lines show one month with an optional account filter; saving an older month selects it. General and Family settings use the sidebar section navigation on desktop and a labeled page selector on mobile; the other settings pages retain their area links until individually reviewed; family membership and optional sign-in access belong in Family. Journal filters group by object and author identity, independently of the channel used for the edit.

### Task navigation and concise overview

The main menu lists financial areas. A wrapping 44px-high area navigation below the page title connects summaries and their records; the parent remains selected in the sidebar. Overview prioritizes net worth, compact module summaries and actionable exceptions. Detailed account lists, duplicate flow charts and repeated Claude actions belong on their owning pages. Methodology on Goals and Financial health uses an explicit disclosure; dates and financial limitations stay with their values.

Net worth history uses the top 3/6/12-month and All presets only. Selected-month values and the percent base date appear in the chart tooltip, on a phone above the plot, where a finger would cover them; a visually hidden summary supports assistive technology. Do not repeat the values, miniature chart or month-boundary selectors underneath the chart. Growth calculations remain below it.


### Allocation records and section hierarchy

Use the existing Onest typography and semantic theme tokens as the shared visual language. Section headings use `--fs-lg`, body text `--fs-md`, metadata `--fs-sm`. `SettingsSection` can place a primary action beside its heading; keep the permission/loading conditions on the action unchanged. The section owns the border and padding: direct child tables use row dividers rather than a second card outline. Inside a Disclosure, sections inherit its surface and are separated by a rule rather than nested card borders.

The months are one row of the shown year: a closed month's split share in whole percent, the exact share or the status in the button's name. One list of accounts sits below it, the month's summary beside it. For account allocation, put the account name first and what it still leaves to split on a secondary line, in the account's currency; missing totals and over-allocation are said in words, the latter in `--error-text`. Amounts are whole; the editor's message about lines above a total keeps the cents. Money is masked in both visible and accessible text. The shown month is named in the list's accessible name; an open-month warning stands above the rows.

Apply these primitives according to the task rather than copying the reference HTML wholesale. Existing routes, navigation, edit dialogs and financial methods remain authoritative. Do not introduce a second font, external chart CDN, decorative gradients or blur-based privacy.


Category management sits below the months on the Categories screen. Present expenses and income as separate labeled lists; each entry keeps its name, kind, one-off status and existing actions. Put Add category in the section header. Show actual group counts and a compact preview: two editable entries per direction, preserving their relative order. Protected system entries remain in the full catalog and in the counts. One explicit "Show all: N" button (`ShowAll`) expands the complete lists in normal document flow, with aria-expanded and aria-controls; avoid nested scrolling or silently clipped catalogs. A successful category creation expands the catalog, keeping the new record visible in the complete list. Offer the standard categories by a button while the family has fewer than five of its own, in the section's menu after that. The manual fallback amount lives in Settings → General. Load catalog-only styles with FlowsScreen rather than the initial bundle.


The month overview uses direct month buttons with visible coverage labels under static year headings. The latest year precedes the shared table, with older years following it so a long history does not push current accounts down. Selecting a month replaces that table; years and months never require disclosure. Short help stays visible.

Month buttons retain semantic fills when selected: green for allocated, amber for unfinished/missing data, red for over-allocation or orphaned records, cyan for sources-only, neutral for zero activity or unknown closure. Use existing theme-aware semantic tint/text tokens. Selection adds the brand border and an underlined month, never replacing the status fill; keyboard focus has an offset outline. Visible status text always accompanies color.

On Assets, unavailable endpoint values and dependent shares and changes use a dash and a localized explanation. A missing balance remains in the list; the figure above the chart says when it is not known. The chart and History leave unavailable calendar slots empty and does not join lines across gaps.

The composition's bars cannot show a holding worth zero or less: while there is one, an info `Notice` under them says how many, that the totals count them and that the list below has them.


## Settings: approved task-screen pattern

Reference implementation: Settings → General (`ParametersView`, `settings-navigation.css`). Apply this pattern to other screens as each is reviewed; it does not restyle existing pages automatically.

- One paper sheet with task groups separated by quiet rules. Content starts at the top. Desktop: label column and control column; mobile: labels above the controls. Section padding 32px desktop / 24px mobile; 16px between label and controls on mobile.
- Text roles: group heading 16px/600 with 24px line height; subgroup heading 14px/500; supporting text `--fs-help` (13px), 20px line height; embedded field labels and save statuses `--fs-meta` (12px), 18px line height. Inputs remain 16px. Use the same role consistently in RU/EN and both themes.
- Spacing belongs to the container. Reset default paragraph/note margins inside the sheet: never add a note margin on top of a grid gap. Use 4px for heading-to-description, 8px for tightly related content, 12px for controls, 16px before a subgroup, 24–32px between tasks.
- Fields: white `--raised` fill in light mode and `--paper` fill in dark mode, with a 1px `--input-border` outline; no grey fill for enabled fields. Preserve the fill on focus and use a 2px `--primary` ring. Persistent labels inside 58px controls, reserved room for units and chevrons. Keep the native input/select behavior and accessible names. Date-order options show today’s date inside the field; no separate date/number example.
- Immediate choices are quiet at rest: show pending/error only at the changed control and confirm success with the existing transient toast (a switch bound to the stored value is its own confirmation and stays silent: Interface conventions, rule 13). Do not repeat a permanent Autosave label. Financial drafts use explicit Cancel/Save; errors preserve drafts. Order: fields, supporting text/state, actions. A missing saved value remains missing until a successful save.
- Inline state notice: use `Notice` with `tone` and `title`: text straight on the card, no plate, padding, border or stripe. A bold lead names the state; the next line names its consequence. Neutral (`--text-1`) for an acceptable fallback such as missing baseline expenses; warning (`--warning-text`) when a result is unavailable, such as real growth without inflation. Do not color ordinary help or routine save feedback. Meaning must remain clear without color.
- In settings navigation, name the group Settings rather than In this section; separate it from global tiles with 28px and its title from links with 8px. Current child gets the strong fill; the footer's parent link gets the soft one (`--primary-16`, `--primary-text`). On mobile General and Family use one native section selector. Other areas keep their navigation until separately reviewed.


## Interface conventions

One role is done one way on every screen. These rules were set after the frontend audit of 2026-12-07 and its review; the owner's rulings are marked.

**Forms and their words**

1. A create form is titled "New X" and submits with a bare "Add"; an edit form is titled "Edit X" and submits with "Save"; a form that performs an action instead of storing a record (check a token, change a password) is titled with its trigger's label and submits with that action's verb.
2. Verbs: **Delete** for a stored record or an access; **Disconnect** for a link to an outside service that can be connected again; **Clear** for emptying a value whose record stays; **Remove** only for a line not saved yet. "Close" (an account, a loan) is a status, not a removal. No "Unlink" and no "Disable".
3. "Cancel" is `.btn--ghost` before the primary button; a dialog with nothing to discard has a ghost "Close" in that place; the way back to a parent is a ghost button with a left arrow and the parent's name; a wizard's previous step is a ghost "Back".
4. No ellipsis in a button or menu label; "…" only marks something in progress ("Saving…") or truncated.
5. Titles, toasts and one-line messages carry no final period.
6. The person a record belongs to is "Owner", a loan's too (the owner's ruling); the family entity is "member"; the login is "personal access", never "account". Goal fields are "Amount to save", "Already saved" and "Deadline".
7. Every name input has `maxLength` `NAME_MAX` (`src/domain`); the server checks it on a new or changed name; a longer name stored earlier stays valid and never blocks saving other fields.
8. Every yes/no is a `Switch`, in a setting that applies at once and in a form saved by its button alike (the owner's ruling).

**Deleting**

9. A deletion asks first when it takes other data with it or ends something outside the app: an account, a loan, a property, a goal, a category, a source's month, a member, a personal access, imported history, clearing lines, every Disconnect. A leaf row inside a record (a valuation, an early payment, a manual rate) and a reference tag are deleted at once, with a toast naming what went: such rows go several in a row, and the change history can bring one back. A line not saved yet is removed without a question.
10. A confirmation is titled "<Verb> <kind> “<name>”?", has at most one sentence on what goes with it (none when nothing does), and its button is the bare verb. It never says "cannot be undone" for a table the change history restores.
11. An inline Delete or Disconnect button is `.btn--danger`; Clear and Remove are ghost or quiet. In a row or a record's head, Delete is the last, danger item of the "···" menu; the "×" of a tag is the one exception.

**Feedback**

12. A completed write of a record shows one toast, "<Thing> added / saved / deleted", with the record's name on the second line (its date for a nameless row; never an amount, since toasts are not masked in privacy mode).
13. A choice that applies at once from a select or pills toasts "Saved". A switch bound to the stored value is silent on success, since its own position is the confirmation, and on failure stays where it was with an error toast. An autosaved draft (the month close) keeps its own status line.
14. Leaving changed input asks "Discard unsaved changes?", whether by closing a dialog (Cancel, Escape, the backdrop), choosing another record, navigating or reloading; `FormDialog` and `useUnsavedChanges` own this, and "changed" means a field differs from its value at opening. The Cancel of an inline draft that appears only once something changed reverts without asking.
15. A failed read is one block where the content would be, replacing only what failed: `PageError` when nothing can be shown, `AdminReadNotice` above cached content; "Could not load data" and "Retry"; no toast.
16. Without the right to edit, what a person cannot do is not drawn (buttons, menus, add rows); what is stored stays readable, a field as text and a switch as a disabled switch; a block that holds information never vanishes; the screen carries one `ViewOnlyNote`.

**Lists, dates and amounts**

17. A truncated list is extended by one `.btn--quiet` under it, "Show all N <things>" / "Show fewer", with `aria-expanded` and `aria-controls` (`ShowAll`); it is not a `Disclosure`, which hides a section.
18. A month is "September 2026" in a sentence or heading, through a phrase format where a preposition governs it (`{{month, byMonth}}`, `fromMonth`, `untilMonth`, `inMonthYear` take a raw `YYYY-MM` and give "by September 2026" in the case the language needs; `{{month, month}}` is the bare "September 2026"); "Sep 2026" in table cells, KPI values and tags; "Sep'26" only on chart ticks; numeric only in and beside a date field (its value, its hint) and in timestamps.
19. A day is long in a sentence ("September 30, 2025": named months keep their language's order); numeric in the family's order in tables, captions under a value and the change history.
20. An amount in a record's own currency goes through the one privacy-aware helper (`useMoney`): always whole units, on record and entry screens too; storage and calculations stay exact. An amount that would round to zero reads "<1 ₽" (">−1 ₽" below zero), never zero; under half a cent is zero (`formatAmount` of `src/i18n/core.ts`). Cents show only in what a person types, exchange rates, percentages, exported files, an error that names the exact figure to fix, and a change of cents alone in the change history. The currency is always shown; a sign several currencies share (`$`, `¥`, `kr`, `£`) is written the longer way the language has ("CA$", "CN¥"), by the formatters themselves.
21. A master–detail record (an account, a loan, a property, a goal) is created in a dialog and edited in place of its head; a list-only record (a category, a member) is created and edited in a dialog; a sub-record (a valuation, an early payment, a rate) is created and edited in its table row. Each record has one screen.

## Content restraint: remove interface noise

Settings → General is the approved reference. Apply these rules when reviewing each subsequent screen, in both languages and themes.

- Every persistent sentence must help the user choose, explain scope or a non-obvious consequence, or prevent a likely mistake. Remove copy that only narrates the interface.
- Say each fact once. Omit subtitles that list the visible sections and descriptions that repeat field labels. Do not replace removed text with decorative icons, badges or extra containers.
- Keep automatic controls quiet at rest. No permanent “Autosave” or “Saved” labels. Show pending feedback beside the affected control, one transient success confirmation (none for a switch, whose position is the confirmation), and an actionable error that remains until resolved. A shared request must not display duplicate statuses beside unrelated fields. Preserve accessible status announcements.
- Keep field labels persistent and accessible. An example goes in the `hint` under the field, never in a placeholder; required instructions, constraints and errors must not depend on a placeholder, hover or focus.
- Keep consequential explanations visible: which people a setting affects, whether account amounts change, and what cannot be calculated without a value. Keep format previews when they reveal a non-obvious effect of a choice.
- Put secondary calculation methodology in the existing disclosure. Do not hide information needed to make the immediate decision. Shorten wording without removing financial meaning.
- Use colored notices only for meaningful states and their consequences. Ordinary help stays plain. Do not repeat a notice's message in surrounding text or rely on color alone.
- Empty collections get one concise explanation and an available next action, without an empty table header. The line is always `.empty` (or its `--tile` / `--block` variant), never a `.note`: a note explains data that is there. Preserve explicit Save/Cancel where users edit financial drafts.
- Review the whole screen at rest, while editing, after success and after failure. Check that shortened RU/EN text remains clear on phones and that removing copy also removes its unused spacing.

Before adding a caption, try these in order:

1. **Draw it.** What a length, a position, a fill, an icon or an empty circle already says gets no words: a comparison is a tick on the bar, a deadline a mark, "not filled" an empty circle.
2. **Name things where they are.** A line is named at its end, a part of a bar under it; a legend, a phrase about how to read the chart and units repeated on every tick go.
3. **A word in every row is a column** or goes: the heading says it once.
4. **One fact, one place.** What the title, the button or the figure beside it says is not said again; a second copy of an advice or a period line goes.
5. **The words stay for a screen reader.** What sight reads from the drawing is an `sr-only` text, `aria-valuetext` or `aria-label`, and a pointer gets it as a tooltip.

Review question: **If this text disappears, does the user lose information needed to choose, act or recover?** If not, remove it. Minimalism must not remove validation, financial consequences, accessible names or error recovery.


### Family settings

Keep the order Members → Telegram bot → Shared chats → Sign-in on the shared General sheet. Show each account owner once as an expandable row; Telegram identity is secondary text. Inside, separate personal messages from website rights; disable access without deleting the owner. Use the existing Disclosure, Switch, Field, Select, Notice and dialogs. Do not repeat the bot heading inside its panel or show an additional table of the same people. Changes to connection or access state need explicit scope and recoverable errors; routine save status stays transient. Sign-in offers no authentication, password and Telegram with the same inset label and 18px chevron spacing. Group financial messages must disclose their audience; describe implemented commands accurately, without implying an AI assistant.


### Notifications

Use the approved settings sheet for Delivery channels → Recipients → Schedule. Keep account identity and sign-in in Family and access. Fold configured bot controls; show connection errors without expanding. Use direct reminder switches for people and chats, with secondary chat settings in a quiet disclosure. Ask for one recipient before test delivery; omit a message-preview block. Show the schedule's fields only while its switch is on. Show Cancel/Save only for a changed schedule, preserve failed drafts, and omit financial rates/freshness. Reuse the mobile section selector and inset fields in both languages and themes.


### Change history

The settings journal uses the same top-aligned 1120px paper sheet and inset-labelled filters as General. Each day has a quiet 14px/500 heading; each log row places the local time at the left, what was done and to what in the middle (changes of one kind, author and minute are one row that opens to their names), and the operation chip and recorded author/source at the right, ending with a disclosure chevron. Amounts stay ink and retain their recorded currencies. Operation chips distinguish added (success), changed (primary), deleted (error), and undone/restored (secondary); these describe actions, never financial performance. On phones the time stays in its own left column and the status/author wrap beneath the change. No exchange-rate freshness or autosave copy appears here.

Rows are collapsed initially. Opening a row reveals the existing permission-checked undo action, with its actual row-level effect on `--warning-16` / `--warning-text`; undo still requires confirmation. Technical details are another disclosure: the complete payload and technical line sit together on `--track`, with 16px padding and `--r-control`. Use Onest 14px/400 for log text, 12px for time metadata and status chips, 13px/20px for supporting text, and 12px/20px monospace only for raw JSON. Privacy masks apply to the readable line, the effect and the payload. Load failures offer retry; filters with no matches keep their controls and a reset action.


### Data settings

Use the shared settings sheet for Backup and export → Restore → Step-by-step setup. Separate the full SQLite backup from CSV analysis exports; state that CSV cannot restore a database. Keep the backup action primary and file selection neutral: the verified restore dialog owns the destructive confirmation. Show the replacement consequence in a warning notice and a completed restore in a neutral inset with the downloadable previous copy.

Fold replacement and deletion last, using the shared Disclosure. Its summary is a line of `--error-text` with no plate. Color stays on the summary, not the entire expanded section. Explain the consequence beside each action, keep the backup reminder visible when expanded, and put the exhaustive deletion/preservation list in a secondary disclosure. Typed confirmations, backup downloads, rights and authentication restrictions remain mandatory. Use 15px/500 action titles and 13px/20px supporting text; stack action rows on phones. Omit financial freshness and use the mobile settings selector.

### Wizard and date preferences

The first-run wizard has four steps: Start, Data, Account owners, Currencies. Keep the desktop card top-aligned (maximum width 1000px, 200px step navigation, 32px column gap); on mobile show overall progress above the current step. Fields use persistent inset labels, 58px height and white light-theme surfaces (`--raised`), `--paper` in dark mode. Keep 24px between groups, 8px between related text, 12px control gaps; supporting text is 13px/20px, introductory text 14px/22px. Add buttons match the 58px input height; select chevrons sit 18px from the right edge. Fixed currency tags have equal 12px horizontal padding and the same minimum touch height as removable tags.

Date format is a family-wide preference available in Start and Settings → General. Offer DMY, MDY and YMD with dots; each option displays today's date in its order. Do not add a separate example, a number-format selector with only one option, or a note about language and currency. Full numeric dates and date-entry masks follow this preference; named months and time-of-day retain their language conventions. Keep the currency-conversion explanation inside its disclosure as an info `Notice`; omit the redundant “currency for totals is always included” note.

### Financial health

One card (`SideSplit`): the metrics in two groups, "Needs work" and "In good shape" ("Not graded" last, when there are any), and beside them how many of the graded ones are fine with a bar. A row (`StatusCard`) is a native disclosure: the metric in plain words (its usual term and meaning are inside), the four zones with its own lit (`ZoneScale`), the value over its assessment in a semantic text token. Pressed, it shows the borders of the zones (`ZoneBar`, a heavier label for the current one), the comparison rows, advice and links. Every row starts folded except a hash target and one with a missing-calculation note: the first group says where to start. In a narrow column the zones go under the name.

### Ask Claude

Advisor is one card (`SideSplit`): what one can ask at the left, the question to copy at the right, and the rules folded under it. Connection steps (Settings, Connect Claude) use quiet numerals and short headings; the address belongs to its step. Connected members and disconnect share a ruled row. The question preview is the single primary action. Help sections use internal rules without nested cards.

## Shared presentation ownership

Before adding a visual element, reuse its existing component or stylesheet.
Pages may arrange shared elements; their appearance belongs to the shared owner.
Use explicit variants for real differences, migrate every equivalent caller and
remove the superseded rule. Do not create a page-specific clone or recolor a
primary button through an ancestor selector.

| Pattern | Owner and supported variation |
| --- | --- |
| Fields and selects | `Field`, `Select`, `UnitSelect`, `controls.css`, `unit-select.css`; the label inside the box (`.field--inset`), a number with its unit (`.input-compound`), navigation select |
| Inline errors | `FieldError`; Field's stable `error` slot or existing useFieldError validation state |
| Loading and load failures | `Loading` never shows the word, only to a screen reader: no className is a page (`PageSkeleton`), a className is a section's box with three `.skeleton-lines`, `quiet` is the boot before the shell; `PageError` with the existing retry callbacks; a page that cannot be shown (no such page, a failed load, a render error) is one `.page-message` card: a sentence and one primary button |
| Skeletons | Existing `Skeleton`/`PageSkeleton`; predictable content loading, not saving actions |
| Continuous progress | `ProgressTrack`, `progress-track.css`; compact/tall; not composition or bullet charts |
| Summary beside a list | `SideSplit`, `FigureMeter`, `FactList`, `side-split.css` |
| Chart legends | `record-charts.css`; common samples, series colors and dashes owned by the chart |
| Dialogs and floating panels | `Dialog`, `ui-surfaces.css`; separate widths, placement and interaction behavior |
| Entity list rows | `record-list.css`; explicit account/property layouts, domain calculations in callers |
| Rows in a card | `.row-list`: a tile or a date, the name over its note, the figure or a chip at the end, hairlines between. |
| Owner filters | `PillsOrMenu` above a page, else `SegmentedPills`, with an `OwnerAvatar` in each item. The active choice is exposed through `aria-pressed`. |
| Periods and views | `SegmentedPills`, the same look on every page. A period is never shown disabled: Assets leaves out the ones without data at their start. |
| Scrollable choices | `SegmentedPills overflow="scroll"`, shared `pills--scroll` style |
| Surfaces and actions | Shared paper surface, `Card plain`, muted button, subtle Notice, square/compact control scopes |

`tests/styles/sharedUi.test.ts` protects these ownership boundaries as part of
`npm run check`. It does not detect every possible semantic duplicate: reviewing
new components against this inventory remains necessary. Preserve labels, focus,
validation, portal boundaries, mobile layouts and dark-mode contrast when
extending a shared owner.

Kept separate on purpose: status, warning and stepper `details` elements (their
lifecycle differs from `Disclosure`); bullet charts, composition bars, range markers
(not `ProgressTrack`); `OptionPicker`, `ThemeChoice` and period
buttons (not `SegmentedPills`); menus keep their own positioning, portals and keyboard
handling over `floating-surface`.
