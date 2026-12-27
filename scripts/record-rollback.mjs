#!/usr/bin/env node
/**
 * Records the cutover and rollback on the real Laravel app, for the static showcase:
 * Vue island → `php artisan flags:set quotes.vue off` → same URL on jQuery → flag on → Vue again.
 *   node scripts/record-rollback.mjs      (needs PHP and Chrome)
 * Output: showcase/public/videos/rollback.webm
 */
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'showcase/public/videos')
const tmpDir = join(root, 'metrics/raw/video')
mkdirSync(outDir, { recursive: true })
rmSync(tmpDir, { recursive: true, force: true })
const PORT = 8031
const db = join(root, 'legacy/database/recording.sqlite')
writeFileSync(db, '')
const env = { ...process.env, APP_ENV: 'local', APP_DEBUG: 'false', APP_URL: `http://127.0.0.1:${PORT}`, SANCTUM_STATEFUL_DOMAINS: `127.0.0.1:${PORT}`, DB_CONNECTION: 'sqlite', DB_DATABASE: db, SESSION_DRIVER: 'file', CACHE_STORE: 'array' }
const artisan = (...args) => execFileSync('php', ['artisan', ...args], { cwd: join(root, 'legacy'), env, encoding: 'utf8' })

execFileSync('pnpm', ['--filter', '@demo/legacy', 'build'], { cwd: root, stdio: 'ignore' })
artisan('migrate:fresh', '--seed', '--force')
const server = spawn('php', ['artisan', 'serve', `--port=${PORT}`], { cwd: join(root, 'legacy'), env, stdio: 'ignore' })
// clean up even when a step below throws: no server left on the port, no recording database left behind (R14-extras-10)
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
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: tmpDir, size: { width: 1280, height: 720 } } })
const page = await ctx.newPage()
page.on('dialog', (d) => d.dismiss())

/** Big caption at the bottom of the frame, so the video explains itself without sound. */
async function caption(text, ms = 2600) {
  await page.evaluate((t) => {
    let el = document.getElementById('__caption')
    if (!el) {
      el = document.createElement('div')
      el.id = '__caption'
      el.setAttribute('style', 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;max-width:90%;padding:14px 22px;border-radius:12px;background:#111827;color:#fff;font:600 20px/1.35 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.35);text-align:center')
      document.body.appendChild(el)
    }
    el.textContent = t
  }, text)
  await page.waitForTimeout(ms)
}

await page.goto(`${base}/legacy/login`)
await page.locator('input[name="email"]').fill('staff@example.test')
await page.locator('input[name="password"]').fill('password')
await Promise.all([page.waitForURL(/quotes\/create/), page.locator('form button, form input[type="submit"]').first().click()])
await page.waitForLoadState('networkidle')
await caption('1 · /quotes/create: the new Vue 3 quote builder, mounted inside the Blade page')

const box = page.getByRole('combobox', { name: /Customer/ })
await box.focus()
await page.keyboard.type('a', { delay: 120 })
await page.getByRole('option').first().waitFor()
await page.keyboard.press('ArrowDown')
await page.keyboard.press('Enter')
await page.getByLabel('Product, line 1').selectOption({ label: 'Laptop 14" (SKU-0001)' })
await caption('Prices from the catalogue, VAT per rate, totals checked by the server', 2400)

artisan('flags:set', 'quotes.vue', 'off')
await caption('2 · Rollback: php artisan flags:set quotes.vue off (no deploy)', 2600)
await page.reload({ waitUntil: 'networkidle' })
await caption('3 · Same URL, the untouched legacy jQuery page is back in seconds', 3000)

artisan('flags:set', 'quotes.vue', 'on')
await caption('4 · Fixed? php artisan flags:set quotes.vue on', 2200)
await page.reload({ waitUntil: 'networkidle' })
await caption('5 · Vue again. Every migrated page has its own flag and its own rollback', 3200)

const video = page.video()
await ctx.close()
await browser.close()
server.kill()
rmSync(db, { force: true })
const recorded = video ? await video.path() : join(tmpDir, readdirSync(tmpDir)[0] ?? '')
renameSync(recorded, join(outDir, 'rollback.webm'))
// H.264 copy for Safari, when ffmpeg is installed (optional)
try {
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', join(outDir, 'rollback.webm'), '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-crf', '28', join(outDir, 'rollback.mp4')])
  // poster frame used by RollbackVideo.vue, so it never goes stale after a re-recording
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-ss', '1', '-i', join(outDir, 'rollback.mp4'), '-frames:v', '1', '-q:v', '4', join(outDir, 'rollback-poster.jpg')])
} catch {
  // never leave the previous recording's MP4 and poster next to a new WebM: browsers play the MP4 first (R15-tool-03)
  rmSync(join(outDir, 'rollback.mp4'), { force: true })
  rmSync(join(outDir, 'rollback-poster.jpg'), { force: true })
  console.log('[record] ffmpeg failed or is missing: only the WebM was written; the old MP4 and poster were removed')
}
console.log('[record] showcase/public/videos/rollback.webm (+ .mp4)')
