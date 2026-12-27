#!/usr/bin/env node
/**
 * Static snapshots of the legacy and migrated pages, for hosts that cannot run
 * PHP (the static showcase (Cloudflare Pages / Vercel)). Real screenshots of the real app, taken locally.
 *   node scripts/snapshots.mjs     (needs PHP and Chrome; builds the islands first)
 * Output: showcase/public/snapshots/*.png + index.json
 */
import { execFileSync, spawn } from 'node:child_process'
import { rmSync, writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = join(root, 'showcase/public/snapshots')
mkdirSync(out, { recursive: true })
const PORT = 8030
const db = join(root, 'legacy/database/snapshots.sqlite')
writeFileSync(db, '')
const env = { ...process.env, APP_ENV: 'local', APP_DEBUG: 'false', APP_URL: `http://127.0.0.1:${PORT}`, SANCTUM_STATEFUL_DOMAINS: `127.0.0.1:${PORT}`, DB_CONNECTION: 'sqlite', DB_DATABASE: db, SESSION_DRIVER: 'file', CACHE_STORE: 'array' }
execFileSync('pnpm', ['--filter', '@demo/legacy', 'build'], { cwd: root, stdio: 'ignore' })
execFileSync('php', ['artisan', 'migrate:fresh', '--seed', '--force'], { cwd: join(root, 'legacy'), env, stdio: 'ignore' })
const server = spawn('php', ['artisan', 'serve', `--port=${PORT}`], { cwd: join(root, 'legacy'), env, stdio: 'ignore' })
// clean up even when a step below throws: no server left on the port, no database left behind (R15-tool-02)
process.on('exit', () => {
  server.kill()
  rmSync(db, { force: true })
})
const base = `http://127.0.0.1:${PORT}`
for (let i = 0; i < 50; i++) {
  try { if ((await fetch(`${base}/up`)).ok) break } catch { /* starting */ }
  await new Promise((r) => setTimeout(r, 200))
}

const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' })
async function session(who) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  page.on('dialog', (d) => d.dismiss())
  await page.goto(`${base}/legacy/login`)
  await page.locator('input[name="email"]').fill(`${who}@example.test`)
  await page.locator('input[name="password"]').fill('password')
  await Promise.all([page.waitForLoadState('networkidle'), page.locator('form button, form input[type="submit"]').first().click()])
  return page
}
const staff = await session('staff')
const portal = await session('portal')

const shots = []
async function shot(page, path, file, caption, prepare) {
  await page.goto(base + path, { waitUntil: 'networkidle' })
  if (prepare) await prepare(page)
  await page.waitForTimeout(400)
  await page.screenshot({ path: join(out, file), fullPage: false })
  shots.push({ file, path, caption })
}

// quoting: the same quote in both versions (two lines, one with a 7% VAT product)
await shot(staff, '/legacy/quotes/create', 'quote-legacy.png', 'Same quote in legacy: the 14% product is taxed at 20% and the discount is taken after VAT', async (p) => {
  const rows = p.locator('#lines tbody tr.line:not(#line-template)')
  await rows.nth(0).locator('.product').selectOption('1')
  await rows.nth(0).locator('.qty').fill('2')
  await rows.nth(0).locator('.qty').dispatchEvent('change')
  await p.getByText('+ Ajouter une ligne').click()
  await rows.nth(1).locator('.product').selectOption('18')
  await p.locator('#quote_discount').fill('5')
  await p.locator('#quote_discount').dispatchEvent('change')
  await p.locator('#quote_discount').dispatchEvent('keyup')
  await p.waitForTimeout(800)
})
await shot(staff, '/quotes/create', 'quote-vue.png', 'Vue island on the same Blade layout: catalogue prices, VAT grouped per rate, server-checked totals', async (p) => {
  const box = p.getByRole('combobox', { name: /Customer/ })
  await box.focus()
  await p.keyboard.type('a')
  await p.getByRole('option').first().waitFor()
  await p.keyboard.press('ArrowDown')
  await p.keyboard.press('Enter')
  await p.getByLabel('Product, line 1').selectOption({ label: 'Laptop 14" (SKU-0001)' })
  await p.getByLabel('Quantity, line 1').fill('2')
  await p.getByRole('button', { name: 'Add line' }).click()
  await p.getByLabel('Product, line 2').selectOption({ index: 4 })
  await p.getByLabel('Quote discount %').fill('5')
})
await shot(staff, '/legacy/quotes', 'list-legacy.png', 'Legacy quote list: downloads every quote, inline onclick sort')
await shot(staff, '/quotes', 'list-vue.png', 'Vue quote list: server-side search, sort and paging, accessible table')
await shot(portal, '/legacy/portal', 'portal-legacy.png', 'Legacy portal: div tabs, unlabelled inputs, duplicated widget')
await shot(portal, '/portal', 'portal-vue.png', 'Vue portal: one notifications component, labelled form, APG tabs')
await shot(staff, '/legacy/onboarding', 'onboarding-legacy.png', 'Legacy onboarding: state on window, lost on refresh')
await shot(staff, '/onboarding', 'onboarding-vue.png', 'Vue onboarding: step validation announced, refresh-safe, Back works', async (p) => {
  await p.evaluate(() => sessionStorage.clear())
  await p.reload({ waitUntil: 'networkidle' })
  await p.getByLabel(/ICE number/).fill('123')
  await p.getByRole('button', { name: 'Continue' }).click()
})
await shot(staff, '/onboarding?lang=ar', 'onboarding-ar.png', 'The same island in Arabic: right-to-left layout from logical CSS, translated validation', async (p) => {
  await p.evaluate(() => sessionStorage.clear())
  await p.goto(`${base}/onboarding?lang=ar`, { waitUntil: 'networkidle' })
  await p.getByLabel(/رقم التعريف الموحد/).fill('123')
  await p.getByRole('button', { name: 'متابعة' }).click()
})
await shot(staff, '/', 'home.png', 'Index of the running Laravel app: every page twice, with its cutover flag')

await browser.close()
server.kill()
rmSync(db, { force: true })
writeFileSync(join(out, 'index.json'), JSON.stringify({ takenAt: new Date().toISOString(), viewport: '1280x860', shots }, null, 2) + '\n')
console.log(`[snapshots] ${shots.length} screenshots in showcase/public/snapshots`)
