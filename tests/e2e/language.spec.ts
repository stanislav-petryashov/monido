import ru from '../../src/locales/ru-RU.json' with { type: 'json' }
import { expect, expectPageShown, test } from './fixtures'

test.beforeEach(async ({ signIn }) => { await signIn() })

test('switching the family language to Russian shows Russian text', async ({ page }) => {
  await page.goto('/settings/general')
  await expectPageShown(page)
  await page.getByRole('combobox', { name: 'Language' }).selectOption('ru-RU')
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru-RU')
  // the family setting, not this tab's: a fresh load of another page is in Russian too
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: ru.routes.overview })).toBeVisible()
})

for (const language of ['ru-RU', 'de-DE']) {
  test(`on a phone the figures start high and nothing sticks out, ${language}`, async ({ page }) => {
    // the entry animation moves the cards while they are measured
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/settings/general')
    await expectPageShown(page)
    await page.locator('select:has(option[value="ru-RU"])').selectOption(language)
    await expect(page.locator('html')).toHaveAttribute('lang', language)
    for (const [path, limit] of [['/', 240], ['/cashflow', 275], ['/cashflow?vs=prev', 275], ['/cashflow?vs=year', 275]] as const) {
      for (const width of [390, 320]) {
        await page.setViewportSize({ width, height: 844 })
        await page.goto(path)
        await expectPageShown(page)
        await page.evaluate(() => document.fonts.ready)
        const where = `${path} at ${width}`
        // a longer title may take a second line: the height is promised for Russian on an ordinary phone
        if (width === 390 && language === 'ru-RU') expect((await page.locator('main .card').first().boundingBox())!.y, where).toBeLessThanOrEqual(limit)
        for (const menu of await page.locator('.radio-menu__text').all()) {
          expect(Math.round((await menu.boundingBox())!.height), where).toBeGreaterThanOrEqual(44)
          await menu.click()
          const list = (await page.getByRole('menu').boundingBox())!
          expect(list.x, where).toBeGreaterThanOrEqual(0)
          expect(list.x + list.width, where).toBeLessThanOrEqual(width)
          // nothing lies over the list: a real click reaches its last choice
          await page.getByRole('menuitemradio').last().click({ trial: true })
          await page.keyboard.press('Escape')
        }
        expect(await page.locator('.radio-menu__text').count(), where).toBe(path === '/' ? 3 : 5)
        // whose figures and the period stand side by side, not spread by the longer row under them
        const [who, period] = await page.locator('.filter-row > .radio-menu .radio-menu__text, .cf-period > .radio-menu .radio-menu__text').evaluateAll(els => els.map(el => el.getBoundingClientRect()).map(r => ({ left: r.left, right: r.right })))
        expect(period!.left - who!.right, where).toBeLessThanOrEqual(12)
        expect(await page.evaluate(() => document.documentElement.scrollWidth), where).toBeLessThanOrEqual(width)
      }
    }
  })
}
