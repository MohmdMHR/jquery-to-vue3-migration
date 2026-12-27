import { defineConfig, devices } from '@playwright/test'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))

const PORT = 8010
const e2eDb = resolve(here, 'legacy/database/e2e.sqlite')

/**
 * E2E runs against the real Laravel app (Blade pages + Vue islands + API) on a
 * throwaway SQLite database. Build the islands first: pnpm --filter @demo/legacy build.
 * CI uses Playwright's Chromium; locally PW_CHANNEL=chrome uses installed Chrome.
 */
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }], ['json', { outputFile: 'test-results/e2e.json' }]] : [['list'], ['json', { outputFile: 'test-results/e2e.json' }]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: 'retain-on-failure',
    ...devices['Desktop Chrome'],
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
  // demo.test is the LAMP/WAMP host in docs/local-setup.md (round-11 tests open it through a host-resolver rule)
  webServer: {
    command: `touch ${e2eDb} && php artisan migrate:fresh --seed --force && php artisan serve --port=${PORT}`,
    cwd: 'legacy',
    url: `http://127.0.0.1:${PORT}/up`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { APP_URL: `http://127.0.0.1:${PORT}`, SANCTUM_STATEFUL_DOMAINS: `127.0.0.1:${PORT},localhost:${PORT},demo.test:${PORT}`, APP_ENV: 'local', APP_DEBUG: 'false', DB_CONNECTION: 'sqlite', DB_DATABASE: e2eDb, SESSION_DRIVER: 'file', CACHE_STORE: 'array', E2E: '1' },
  },
})
