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

test('the net-worth tooltip stands clear of its point, in a narrow window too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const width of [1280, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expectPageShown(page)
    const plot = page.locator('.capital-chart__plot')
    await plot.scrollIntoViewIfNeeded()
    const box = (await plot.boundingBox())!
    for (const share of [.3, .45, .5, .55, .6, .9]) {
      const x = box.x + box.width * share
      await page.mouse.move(x, box.y + box.height / 2)
      // the chart answers the pointer a frame later
      await expect(async () => {
        const tip = (await page.locator('.capital-chart__tooltip').boundingBox())!
        expect(x < tip.x || x > tip.x + tip.width, `${share} at ${width}: ${x} in ${tip.x}..${tip.x + tip.width}`).toBe(true)
        expect(tip.x, `${share} at ${width}`).toBeGreaterThanOrEqual(box.x)
        expect(tip.x + tip.width, `${share} at ${width}`).toBeLessThanOrEqual(box.x + box.width + 1)
      }).toPass({ timeout: 3000 })
    }
  }
})
