import { execFileSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page } from '@playwright/test'

const legacyDir = resolve(dirname(fileURLToPath(import.meta.url)), '../legacy')
const env = { ...process.env, APP_ENV: 'local', DB_CONNECTION: 'sqlite', DB_DATABASE: resolve(legacyDir, 'database/e2e.sqlite') }

/** Run an artisan command against the E2E database (e.g. flip a flag). */
export function artisan(...args: string[]): string {
  return execFileSync('php', ['artisan', ...args], { cwd: legacyDir, env, encoding: 'utf8' })
}

export function sql(query: string): string {
  return artisan('tinker', '--execute', `echo json_encode(DB::select(${JSON.stringify(query)}));`).trim()
}

export function count(table: string): number {
  const rows = JSON.parse(sql(`select count(*) as n from ${table}`)) as { n: number }[]
  return rows[0]?.n ?? -1
}

/** WCAG 2.2 AA scan; fails the test on any violation and prints what broke. */
export async function expectNoA11yViolations(page: Page, include?: string) {
  let builder = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
  if (include) builder = builder.include(include)
  const { violations } = await builder.analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([])
  // axe 4.14 retired its duplicate-id rules (only duplicate-id-aria runs), so check unique ids here (L-022, R14-claims-06)
  const duplicateIds = await page.evaluate((scope) => {
    const root = scope ? document.querySelector(scope) : document
    const ids = [...(root?.querySelectorAll('[id]') ?? [])].map((el) => el.id)
    return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))]
  }, include ?? null)
  expect(duplicateIds, 'duplicate ids').toEqual([])
}

/** Any alert() means injected script ran. */
export function failOnDialog(page: Page) {
  page.on('dialog', async (d) => {
    await d.dismiss()
    throw new Error(`Unexpected dialog (script injection?): ${d.message()}`)
  })
}

export async function login(page: Page, who: 'portal' | 'staff' = 'portal') {
  await page.goto('/legacy/login')
  await page.locator('input[name="email"]').fill(`${who}@example.test`)
  await page.locator('input[name="password"]').fill('password')
  await Promise.all([page.waitForURL(who === 'portal' ? /\/portal$/ : /quotes\/create/), page.locator('form button, form input[type="submit"]').first().click()])
}

/** Pick the first customer with the keyboard (the combobox is debounced and async). */
export async function pickCustomer(page: Page, query = 'a') {
  const box = page.getByRole('combobox', { name: /Customer/ })
  await box.focus()
  await page.keyboard.type(query)
  await expect(page.getByRole('option').first()).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(box).not.toHaveValue(query)
}
