import { expect, expectPageShown, test } from './fixtures'

test.beforeEach(async ({ signIn }) => { await signIn() })

// a link inside a sentence is as high as its line (WCAG 2.5.8 leaves those out); a .row-press is pressed by its whole row (::after)
const IN_TEXT = '.link-button:not(.close-table__unchanged), .link-accent, .link-quiet, .row-press'

for (const path of ['/', '/close', '/assets', '/cashflow', '/goals', '/loans']) {
  test(`${path}: every button is at least 24 px on a desktop`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(path)
    await expectPageShown(page)
    const low = await page.evaluate(inText => [...document.querySelectorAll<HTMLElement>('button, [role="button"], a.btn')].flatMap(el => {
      const { width, height } = el.getBoundingClientRect()
      const least = el.matches('.close-table__unchanged') ? 32 : 24
      // an element of no size is not on the screen
      return !width || el.matches(inText) || el.matches('.sr-only') || (height >= least && width >= 24) ? [] : [`${el.className || el.tagName} "${(el.ariaLabel ?? el.textContent ?? '').slice(0, 40)}" ${Math.round(width)}x${Math.round(height)}`]
    }), IN_TEXT)
    expect(low).toEqual([])
  })
}
