import { CSS_FILES, readCss } from '../helpers/css'

/**
 * One element, one look: changing a shared element (or a token) changes it on every page. So a page's stylesheet places
 * a shared element and never repaints it, and draws no surface of its own: the look lives in an owner stylesheet.
 */
const OWNERS = new Set([
  'src/styles/tokens.css', 'src/styles/controls.css', 'src/styles/ui-surfaces.css', 'src/styles/record-list.css',
  'src/styles/progress-track.css', 'src/styles/side-split.css', 'src/styles/status-card.css', 'src/styles/disclosure.css', 'src/styles/record-charts.css',
])
const SHARED = ['card', 'btn', 'chip', 'pills', 'pills__item', 'avatar', 'lane__avatar', 'notice', 'ring', 'alert', 'kpi', 'kpis', 'delta', 'note', 'empty', 'switch', 'floating-surface', 'progress-track', 'side-split', 'figure-meter', 'done-mark', 'row-list', 'row-list__row', 'row-list__text', 'row-list__value']
/** What an element looks like; its size and place are the page's */
const LOOK = /(?:^|;)\s*(?:background(?:-color)?|color|border(?:-(?:color|radius|top|right|bottom|left))?|font-size|font-weight|box-shadow)\s*:/
const SURFACE = /(?:^|;)\s*background(?:-color)?\s*:\s*var\(--(?:paper|raised|track|primary-16)\)/
const ROUNDED = /(?:^|;)\s*border-radius\s*:/

interface Rule { file: string; selector: string; body: string }
const rulesOf = (file: string, css: string): Rule[] =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(m => m[1].split(/,(?![^(]*\))/).map(s => ({ file, selector: s.trim().replace(/\s+/g, ' '), body: m[2] })))
const pageRules = CSS_FILES.filter(f => !OWNERS.has(f)).flatMap(f => rulesOf(f, readCss(f)))

/** The compound the rule paints: the last one of the selector */
const subject = (selector: string) => selector.split(/[\s>+~]+(?![^(]*\))/).at(-1) ?? ''
const repaints = ({ selector, body }: Rule) =>
  LOOK.test(body) && [...subject(selector).matchAll(/\.([\w-]+)/g)].some(m => SHARED.includes(m[1].replace(/--.*$/, '')))
const ownSurface = ({ body }: Rule) => SURFACE.test(body) && ROUNDED.test(body)

/** Repaints that stay, each with its reason */
const REPAINT_ALLOWED: Record<string, string> = {}
/** Surfaces a page draws itself: a control of its own kind, used in one place. Colours and corners still come from the tokens */
const SURFACE_ALLOWED: Record<string, string> = {
  '.tile': 'a place in the menu',
  '.sidebar__tiles .sidebar__floor': 'the panel of a menu tile\'s pages',
  '.radio-menu__text': 'the button that opens a RadioMenu',
  '.input-compound': 'the frame of an amount with its currency',
  '.tag': 'a removable value of a list field',
  '.acc-tag': 'a fact about a record beside its name: neutral, not a status Chip',
  '.month-ledger__entry': 'a month of the year strip, coloured by its status',
  '.month-ledger__arrow': 'the year strip\'s arrow',
  '.setup-progress': 'a native <progress>, which takes no shared class for its inner bar',
  '.capital-chart__tooltip': 'the chart tooltip',
  '.acc-heat__cell': 'a cell of the heatmap',
  '.ln-opt': 'a radio card of the early-payment choice',
  '.ln-time__bar > .ln-time__dot': 'a mark on the loan\'s term bar',
  '.ln-payment-section .ln-payment-row': 'a table row turned into a card on a phone',
  '.ln-payment-section .re-edrow': 'a table row turned into a card on a phone',
  '.ln-sched tbody tr': 'a table row turned into a card on a phone',
  '.gl-shares tr.gl-shares__sel': 'the selected row of a table turned into cards on a phone',
}

describe('the rule itself', () => {
  const one = (css: string) => rulesOf('x.css', css)[0]
  it('sees a repaint in a page context, not a placement', () => {
    expect(repaints(one('.goals .btn { border-radius: var(--r-tile); }'))).toBe(true)
    expect(repaints(one('.goals > .chip--x:hover { color: var(--text-1); }'))).toBe(true)
    expect(repaints(one('.goals .btn { min-height: 44px; margin: 0; }'))).toBe(false)
    expect(repaints(one('.btn .goals__icon { color: var(--text-1); }'))).toBe(false)
  })
  it('sees a surface drawn by a page', () => {
    expect(ownSurface(one('.goals__box { background: var(--track); border-radius: var(--r-tile); }'))).toBe(true)
    expect(ownSurface(one('.goals__row { background: var(--track); }'))).toBe(false)
  })
})

describe('the design system is connected', () => {
  it('no page repaints a shared element: change its look in the owner stylesheet', () => {
    expect([...new Set(pageRules.filter(repaints).map(r => r.selector))].sort()).toEqual(Object.keys(REPAINT_ALLOWED).sort())
  })

  it('no page draws its own card, well, track or float: join the group in tokens.css or ui-surfaces.css', () => {
    expect([...new Set(pageRules.filter(ownSurface).map(r => r.selector))].sort()).toEqual(Object.keys(SURFACE_ALLOWED).sort())
  })

  it('every block is closed: an open one swallows the rules after it', () => {
    const open = CSS_FILES.filter(f => { const css = readCss(f).replace(/\/\*[\s\S]*?\*\//g, ''); return css.split('{').length !== css.split('}').length })
    expect(open).toEqual([])
  })

  it('corners and shadows are tokens', () => {
    const raw = CSS_FILES.flatMap(f => rulesOf(f, readCss(f))).filter(({ body }) =>
      [...body.matchAll(/border(?:-[a-z]+)*-radius\s*:\s*([^;]+)/g)].some(m => /[1-9]\d*(?:px|%|rem|em)/.test(m[1]))
      || [...body.matchAll(/box-shadow\s*:\s*([^;]+)/g)].some(m => !/^(?:none|inset .*|var\(--shadow-[a-z]+\))$/.test(m[1].trim())))
    expect(raw.map(r => `${r.file}: ${r.selector}`)).toEqual([])
  })
})
