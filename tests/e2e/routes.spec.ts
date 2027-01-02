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
    // a moved address lands on its new page, any other keeps its own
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

test('the period is compared with the one before it, and the address keeps the choice', async ({ page }) => {
  await page.goto('/cashflow')
  await expectPageShown(page)
  await page.getByRole('button', { name: /^Compare with/ }).click()
  await page.getByRole('menuitemradio', { name: /^vs previous/ }).click()
  await expect(page).toHaveURL(/vs=prev/)
  await page.reload()
  await expect(page.getByRole('button', { name: /^Compare with/ })).toHaveText('Compare with the previous')
})
