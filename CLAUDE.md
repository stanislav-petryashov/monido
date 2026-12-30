# Monido: CLAUDE.md

A family net worth dashboard: an SPA (React, ECharts) + a Node server on Hono, SQLite via `node:sqlite`. The server computes the snapshot in its base currency (`/api/snapshot`) with the pure domain layer `src/domain/`, the SPA draws it; data is entered in the month-close wizard and on the records screens (`section: 'data'`).

The code map, the data model, the how-tos "new metric / table / module / translation key / language" and the test layout: `docs/architecture.md`. The database schema: `docs/schema.md`. The design system: `docs/design-system.md`. Deployment: `docs/deploy-docker.md`.

## Commands

```bash
npm run dev                      # server :8080 (database ./data-dev) + Vite :5173
npm run check                    # lint + knip (both modes) + tests + build + size budgets, before every push
npx vitest run                   # tests only
npm run db:seed -- --reset-demo  # demo data in ./data-dev
docker compose up -d             # production, data in the volume `data`
```

## Domain rules (`src/domain`: pure functions, no SQLite/fetch/React)

1. All snapshot amounts are in the snapshot's currency (`baseCurrency`); conversion only via `convert()`; a currency without a rate → `null` + a warning.
2. A balance is the last day of the month, a flow is the first; all dates are UTC (`dates.ts`).
3. Net worth for month M uses the rate of the last day of M; balances from earlier months are not carried over.
4. Monthly metrics use the last closed month with data, not the calendar one.
5. Pages do not sum raw rows: whatever more than one page needs is computed in the domain.
6. The dashboard sees only closed months (`closed_months`); a month is closed whole and in order in the wizard.

## Design system

- Colors are only the tokens of `src/styles/tokens.css`; hex and `rgb()` are allowed only there, in `src/lib/chartColors.ts`, in the static logo SVGs (`public/favicon.svg`, `docs/assets/logo.svg`; `LogoMark` itself uses tokens) and in the browser colours of `public/manifest.webmanifest` and `index.html` (the `--bg` tokens, checked by a test). `--primary` is the interactive, the selected and the main data series, never decoration; `--error`/`--warning`/`--success` are an assessment, not the sign of an amount; colored text is only `--X-text`.
- Blue (`--primary`) means here-and-now: the selected item, one primary button per screen and every button that adds a record ("Add account"; inside an open form the "add a row" button is neutral, the header's add button and Save stay blue), the current period on a chart, the main data series, progress fills, focus, links, the logo; also the icon on its pale tile (`Avatar`) beside a row's name; never titles, deltas or bare decoration.
- One element, one look: a shared element is painted in one owner stylesheet (`tokens.css`, `ui-surfaces.css`, `controls.css` and the others named in `tests/styles/connected.test.ts`), so a change there reaches every page. A page's stylesheet only places and sizes it; a new card, well, bar track or floating panel joins its group in the owner stylesheet instead of repeating the look. The test fails on a repaint or a copy.
- Two themes, only through tokens; components do not know about the theme. Charts get the theme through `useChartTheme()`.
- Spacing and radii are the scales `--sp-*`, `--r-*`; raw px in `padding`/`margin`/`gap` are forbidden. The font is Onest, sizes `--fs-*`.
- `Card` is the one surface: `--paper` on the tinted ground, no border, no shadow, and no second surface inside it: rows are parted by `--rule` hairlines; menus and dialogs float on `--raised` with `--shadow-float`; the main number is one large figure per page, weight 400 (a KPI strip, `.hl__value`); `Chip` is status only.
- Numbers go through `fmtNum` / `fmtPct` / `fmtMonths` / `fmtMoney`, not `toFixed`; figures are weight 400. Icons are Tabler, passed as a prop through `createElement`.
- Before writing a UI element, find a shared one with `grep -rn "use:" design/` (the catalog, `npm run dev` → `/design/`) and reuse it; a new shared element gets its registry entry in the same change.
- Menus and dialogs do not write their own mechanics: `usePopover`, `Dialog` + `useModalDialog`. Writing is `apiSend`; server reads are `useQuery`, writes are `useMutation` + invalidate; Records-section keys start with `'admin'`.

## Boundaries

- The core does not know module names. A new core ↔ module link is a new extension point, not an `if`; the permitted exceptions are listed in `docs/architecture.md` and, for imports, in `eslint.config.js` (`MODULE_FILES`), which also keeps `src/domain` pure. Modules are always on; the only per-module condition is `notInDemo` (absent in the public demo).
- `schema.sql` creates empty databases only. An existing database is brought up to date only by a step in `STEPS` (`src/server/schema.ts`: it adds tables or indexes and may fill a new table from existing ones, then drop the table it replaces; it never edits rows in place; a copy is kept first), then validated. A schema change bumps `SCHEMA_VERSION`, adds its step and needs an explicit data-preserving update plan for the installations and their backups.
- An export used only by tests is a test seam, marked `@public` in JSDoc; otherwise `knip --production` rejects it.

## Language

- Everything in the repository is English; files named `ru-RU.json` under `src/locales/`, the design catalog locale `design/locales/ru-RU.json`, the demo data file `src/demo/ru-RU.json`, `README.ru-RU.md` and the README language bar are the only places with Cyrillic (`tests/i18n/noCyrillic.test.ts`). The translated READMEs (`README.<lang>.md`) follow `README.md`.
- User-visible text only through translation keys: `useTranslation()` / `t()`; a JSX literal is a lint error (`i18next/no-literal-string`). Markup inside a sentence: one key and `<Trans>`, not glued fragments.
- A new or changed text is translated into all seven languages in the same change, with the glossary of `docs/translating.md`; de, es, fr, pt-BR, zh-CN and the translated READMEs are written by an agent on Claude Fable (the owner's rule since 2026-12-28). A removed key is removed from all seven (`tests/i18n/locales.test.ts` checks both).
- The domain and the server return keys and params, not text.

## Maintenance

Added, removed or renamed a file, component, hook or export? Update `docs/architecture.md`: the test `tests/docs/architecture.test.ts` checks that every path there exists and every `src/` file is mentioned. Unused CSS classes and tokens are caught by `tests/styles/deadCss.test.ts`. User-facing changes go in `docs/user-guide.md`.

Every change a user or operator would notice gets a line in `CHANGELOG.md` under `[Unreleased]` (Keep a Changelog, SemVer). A release is a `vX.Y.Z` tag cut as in `docs/maintaining.md` "Cutting a later release"; CI publishes the image, the GitHub release and the demo. `master` and `v*` tags are protected: changes land through a PR with a green `check`.
