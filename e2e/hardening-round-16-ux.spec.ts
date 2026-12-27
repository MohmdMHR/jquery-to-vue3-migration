import { createServer, type Server } from 'node:http'
import { readFile } from 'node:fs/promises'
import { dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'

const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../showcase/dist')
const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.svg': 'image/svg+xml' }
let server: Server
const SHOW = 'http://127.0.0.1:8096/'

test.beforeAll(async () => {
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url ?? '/', SHOW).pathname)
    const file = join(dist, path.endsWith('/') ? `${path}index.html` : path)
    try {
      const body = await readFile(file)
      res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' })
      res.end(body)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  await new Promise<void>((r) => server.listen(8096, '127.0.0.1', r))
})
test.afterAll(() => new Promise<void>((r) => server.close(() => r())))

async function freshOnboarding(page: Page, query = '') {
  await page.goto(`/onboarding${query}`)
  await page.evaluate(() => sessionStorage.clear())
  await page.goto(`/onboarding${query}`)
}

test.describe('hardening round 16 (UX + accessibility)', () => {
  // R16-ux-01
  test('R16-ux-01 showcase: the hero button "Watch a rollback (19 s)" jumps to the screenshots; the video is more than a screen further down', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto(SHOW)
    await page.getByRole('link', { name: /Watch a rollback/ }).click()
    await expect.poll(() => page.evaluate(() => Math.round(scrollY)), { timeout: 3000 }).toBeGreaterThan(0)
    await page.waitForTimeout(1000) // smooth scroll settles
    const v = await page.evaluate(() => ({ top: Math.round(document.querySelector('video')!.getBoundingClientRect().top), vh: innerHeight }))
    expect(v.top, `after the jump the video starts at y=${v.top}, below the ${v.vh}px viewport`).toBeLessThan(v.vh)
  })

  // R16-ux-02
  test('R16-ux-02 UiTabs wrapped to two rows (showcase "Systems" tabs at 375px): the first row, selected tab included, floats above the tablist border line', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    await page.goto(SHOW)
    // fixed: each tab draws its own bottom line, so every row (wrapped or not) sits on one; no floating underline
    const tabs = await page.getByRole('tablist', { name: 'Systems' }).evaluate((l) =>
      [...l.querySelectorAll('[role="tab"]')].map((t) => ({ name: t.textContent?.trim(), line: parseFloat(getComputedStyle(t).borderBottomWidth), rowTop: Math.round(t.getBoundingClientRect().top) })),
    )
    expect(new Set(tabs.map((t) => t.rowTop)).size, 'the tabs wrap to more than one row at 375px').toBeGreaterThan(1)
    expect(tabs.filter((t) => t.line < 1).map((t) => t.name), 'tabs without their own underline').toEqual([])
  })

  // R16-ux-03
  test('R16-ux-03 onboarding: opening /onboarding?lang=ar strips ?lang= from the address bar on load, so the link a visitor copies opens in another language', async ({ page, browser }) => {
    await freshOnboarding(page, '?lang=ar')
    await expect(page.locator('section[lang="ar"]')).toBeVisible()
    await expect(page).toHaveURL(/step=company/)
    const copied = page.url()
    const other = await browser.newContext({ locale: 'en-US' })
    const fresh = await other.newPage()
    await fresh.goto(copied)
    await expect(fresh.locator('section[dir]'), `the copied address ${copied} no longer carries the language`).toHaveAttribute('lang', 'ar')
    await other.close()
  })
})
