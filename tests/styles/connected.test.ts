import { CSS_FILES, readCss } from '../helpers/css'

/**
 * One element, one look: changing a shared element (or a token) changes it on every page. So a page's stylesheet places
 * a shared element and never repaints it, and draws no surface of its own: the look lives in an owner stylesheet.
 */
const OWNERS = new Set([
  'src/styles/tokens.css', 'src/styles/controls.css', 'src/styles/ui-surfaces.css', 'src/styles/record-list.css',
  'src/styles/unit-select.css', 'src/styles/progress-track.css', 'src/styles/side-split.css', 'src/styles/status-card.css', 'src/styles/disclosure.css', 'src/styles/record-charts.css', 'src/styles/record-detail.css',
])
/** Shared whatever the stylesheets say: a page's own rule for one of these is a repaint */
const ALWAYS_SHARED = ['card', 'btn', 'chip', 'pills', 'pills__item', 'avatar', 'lane__avatar', 'notice', 'ring', 'alert', 'kpi', 'kpis', 'delta', 'note', 'empty', 'switch', 'floating-surface', 'progress-track', 'side-split', 'figure-meter', 'done-mark', 'row-list', 'row-list__row', 'row-list__text', 'row-list__value', 'fact-list', 'bar-list', 'admin-input', 'admin-select', 'option-picker']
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
const classesPainted = (selector: string) => [...subject(selector).matchAll(/\.([\w-]+)/g)].map(m => m[1].replace(/--.*$/, ''))
/** A state or the tabular-figures utility says nothing about whose the element is */
const NOT_AN_ELEMENT = /^(?:is-.*|num)$/
/**
 * The shared elements: what an owner stylesheet paints. A page's own element that only joins a group there (`.card, .x`)
 * stays the page's: it has a rule of its own in the page's stylesheet and none alone in an owner's.
 */
const ownerRules = [...OWNERS].flatMap(f => rulesOf(f, readCss(f)))
const paintedAlone = (file: string) => [...readCss(file).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(m => /^\s*\.[\w-]+\s*$/.test(m[1]) && LOOK.test(m[2])).map(m => m[1].trim().slice(1))
const pagesOwn = new Set(pageRules.filter(r => /^\.[\w-]+$/.test(r.selector)).map(r => r.selector.slice(1)))
const SHARED = new Set([
  ...ALWAYS_SHARED, ...[...OWNERS].flatMap(paintedAlone),
  ...ownerRules.filter(r => LOOK.test(r.body)).flatMap(r => classesPainted(r.selector)).filter(c => !pagesOwn.has(c)),
].filter(c => !NOT_AN_ELEMENT.test(c)))

const repaints = ({ selector, body }: Rule) =>
  LOOK.test(body) && classesPainted(selector).some(c => SHARED.has(c))
const ownSurface = ({ body }: Rule) => SURFACE.test(body) && ROUNDED.test(body)

/** Repaints that stay, each with its reason */
const REPAINT_ALLOWED: Record<string, string> = {}
/** Surfaces a page draws itself: a control of its own kind, used in one place. Colours and corners still come from the tokens */
const SURFACE_ALLOWED: Record<string, string> = {
  '.tile': 'a place in the menu',
  '.sidebar__tiles .sidebar__floor': 'the panel of a menu tile\'s pages',
  '.radio-menu__text': 'the button that opens a RadioMenu',
  '.tag': 'a removable value of a list field',
  '.setup-progress': 'a native <progress>, which takes no shared class for its inner bar',
  '.capital-chart__tooltip': 'the chart tooltip',
  '.ln-opt': 'a radio card of the early-payment choice',
}

describe('the rule itself', () => {
  const one = (css: string) => rulesOf('x.css', css)[0]
  it('sees a repaint in a page context, not a placement', () => {
    expect(repaints(one('.goals .btn { border-radius: var(--r-tile); }'))).toBe(true)
    expect(repaints(one('.goals > .chip--x:hover { color: var(--text-1); }'))).toBe(true)
    expect(repaints(one('.goals .btn { min-height: 44px; margin: 0; }'))).toBe(false)
    expect(repaints(one('.btn .goals__icon { color: var(--text-1); }'))).toBe(false)
  })
  it('finds the shared elements in the owner stylesheets, and leaves a page its own', () => {
    for (const shared of ['disclosure__title', 'disclosure-group', 'empty__title', 'admin-input']) expect(SHARED, shared).toContain(shared)
    for (const own of ['avail-ed', 're-editor', 'tile', 'num', 'is-current']) expect(SHARED, own).not.toContain(own)
    expect(repaints(one('.journal-entry .disclosure__title { font-size: var(--fs-sm); }'))).toBe(true)
    expect(repaints(one('.re-editor :is(.admin-input, .option-picker) { background: var(--paper); }'))).toBe(true)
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
