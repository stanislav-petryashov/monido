import { expect, expectPageShown, test } from './fixtures'

// every page of the menu and the pages reached from them (src/routes.ts and the modules' client.tsx); /setup is left
// out: it is the setup wizard, which a seeded family has finished
const ROUTES = [
  '/', '/assets', '/available-money', '/cashflow', '/cashflow/categories', '/goals', '/health',
  '/advisor', '/advisor/ask', '/advisor/connect', '/settings/claude', '/close', '/accounts', '/real-estate', '/loans',
  '/settings/general', '/settings/family', '/settings/reminders', '/settings/history', '/settings/data',
]

// an address that moved lands on its new page
const LANDS_ON: Record<string, string> = { '/advisor/ask': '/advisor' }

test.beforeEach(async ({ signIn }) => { await signIn() })

for (const route of ROUTES) {
  test(`${route} opens`, async ({ page }) => {
    await page.goto(route)
    await expectPageShown(page)
    // an unknown address is sent to the Overview: a route that vanished would pass the checks above
    expect(new URL(page.url()).pathname).toBe(LANDS_ON[route] ?? route)
  })
}

test('Income and expenses for a year shows where the money went, for the family and one person', async ({ page }) => {
  await page.goto('/cashflow?p=year')
  await expectPageShown(page)
  const card = page.getByRole('region', { name: 'Where the money came from and where it went' })
  const picture = card.getByRole('img', { name: /^Came from/ })
  const family = await picture.getAttribute('aria-label')
  await page.getByRole('button', { name: 'Whole family' }).locator('~ button').first().click()
  await expect(picture).not.toHaveAttribute('aria-label', family!)
})
