// End-to-end tests in a real browser against the built app: `npm run e2e` (builds first), .github/workflows/e2e.yml in CI.
// Runs in Chromium and in WebKit (Safari's engine), each with two servers on fresh temporary databases
// (tests/e2e/server.ts): the family app and the demo.
import { defineConfig } from '@playwright/test'

// Each browser gets its own pair of servers: the first run sets the password and the last test switches the language,
// so two browsers cannot share a database
const BROWSERS = [
  { browserName: 'chromium', app: 'http://127.0.0.1:41731', demo: 'http://127.0.0.1:41732' },
  { browserName: 'webkit', app: 'http://127.0.0.1:41733', demo: 'http://127.0.0.1:41734' },
] as const

const server = (url: string, flag = '') => ({
  command: `node --import tsx tests/e2e/server.ts ${new URL(url).port} ${flag}`,
  url: `${url}/api/health`,
  reuseExistingServer: false,
  timeout: 60_000,
  // the wrapper removes its temporary DATA_DIR once the server has stopped
  gracefulShutdown: { signal: 'SIGTERM' as const, timeout: 5_000 },
})

export default defineConfig({
  testDir: 'tests/e2e',
  workers: 2,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    locale: 'en-US',
    timezoneId: 'UTC',
    trace: 'retain-on-failure',
  },
  // the first run sets the family password the others sign in with; the family language is switched last, as every
  // other test reads the English screens
  projects: BROWSERS.flatMap(({ browserName, app, demo }) => {
    // as in scripts/screenshots.ts: PW_CHANNEL=chrome uses the installed Chrome instead of Playwright's Chromium
    const use = { browserName, baseURL: app, channel: browserName === 'chromium' ? process.env.PW_CHANNEL : undefined }
    return [
      { name: `${browserName}-first-run`, testMatch: 'firstRun.spec.ts', use },
      { name: `${browserName}-app`, testMatch: ['routes.spec.ts', 'monthClose.spec.ts', 'privacy.spec.ts', 'targets.spec.ts'], use, dependencies: [`${browserName}-first-run`] },
      { name: `${browserName}-language`, testMatch: 'language.spec.ts', use, dependencies: [`${browserName}-app`] },
      { name: `${browserName}-demo`, testMatch: 'demo.spec.ts', use: { ...use, baseURL: demo } },
    ]
  }),
  webServer: BROWSERS.flatMap(({ app, demo }) => [server(app), server(demo, '--demo')]),
})
