import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readFileSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

const legacyDir = resolve(dirname(fileURLToPath(import.meta.url)), '../legacy')
const hotFile = resolve(legacyDir, 'public/hot')

test.describe('hardening round 10', () => {
  test('R10-04 docs/local-setup.md Option B "pnpm --filter @demo/legacy dev (hot reload)": hot reload is blocked: the local CSP allows ws://localhost:5174 while laravel-vite-plugin publishes the dev server as an IP ([::1] or 127.0.0.1), so the HMR socket is refused on every island page', async ({ page }) => {
    test.setTimeout(90_000)
    let vite: ChildProcess | undefined
    const csp: string[] = []
    page.on('console', (m) => {
      if (/Content Security Policy/i.test(m.text())) csp.push(m.text())
    })
    try {
      // what `pnpm --filter @demo/legacy dev` runs (legacy/package.json "dev": "vite")
      // laravel-vite-plugin refuses to start the dev server when it sees CI; this test is about that dev server
      vite = spawn('npx', ['vite'], { cwd: legacyDir, stdio: 'ignore', detached: true, env: { ...process.env, LARAVEL_BYPASS_ENV_CHECK: '1' } })
      await expect.poll(() => existsSync(hotFile), { timeout: 30_000 }).toBe(true)
      const devUrl = readFileSync(hotFile, 'utf8').trim()

      await page.goto('/onboarding') // APP_ENV=local (playwright.config.ts): the dev-server CSP branch of SecurityHeaders
      const island = page.locator('[data-island="onboarding"]')
      await page.waitForTimeout(8_000) // dev mode compiles on first request
      const state = await island.getAttribute('data-island-state')

      expect(state, 'the island itself mounts (nonce)').toBe('mounted')
      expect({ devUrl, cspViolations: csp.slice(0, 2) }, 'the documented hot-reload setup is blocked by our own CSP').toEqual({ devUrl, cspViolations: [] })
    } finally {
      if (vite?.pid) {
        try {
          process.kill(-vite.pid, 'SIGTERM')
        } catch {
          /* already gone */
        }
      }
      await new Promise((r) => setTimeout(r, 1_000))
      rmSync(hotFile, { force: true }) // never leave the dev-server marker behind for the other specs
    }
  })
})
