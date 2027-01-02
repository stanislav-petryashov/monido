import { expect, test } from './fixtures'

test('the demo starts a sandbox from the sign-in page and shows the Overview', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Try the demo' })).toBeVisible()
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible()
})

test('on a phone the sign-in button and its message are in view without scrolling, and cover nothing at the end', async ({ page, errors }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/api/auth/login', route => route.fulfill({ status: 429, json: { error: { code: 'demo_ip_limit', params: { retryAfter: 601 } } } }))
  await page.goto('/')
  const button = page.getByRole('button', { name: 'Sign in' })
  await expect(button).toBeInViewport({ ratio: 1 })
  await button.click()
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const top = async (selector: string) => (await page.locator(selector).boundingBox())!
  const note = await top('.login__note'), alert = await top('.login__error'), submit = await top('.login__submit')
  expect(note.y + note.height).toBeLessThanOrEqual(alert.y)
  expect(alert.y + alert.height).toBeLessThanOrEqual(submit.y)
  // the browser logs the refused request itself
  errors.splice(0, errors.length, ...errors.filter(e => !e.includes('status of 429')))
})

test("on a phone the demo's clock and the currency menu stand apart", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.getByRole('button', { name: 'Sign in' }).click()
  const currency = page.locator('.title-row__tools .currency-switch')
  await expect(currency).toBeVisible()
  const tools = await page.locator('.title-row__tools > *').evaluateAll(els => els.map(el => el.getBoundingClientRect()).filter(r => r.width).map(r => [r.left, r.right]))
  const at = tools.findIndex(([left]) => left > tools[0][0])
  expect(tools[at][0] - tools[at - 1][1]).toBeGreaterThanOrEqual(8)
})
