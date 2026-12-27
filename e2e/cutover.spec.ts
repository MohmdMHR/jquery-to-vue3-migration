import { expect, test } from '@playwright/test'
import { artisan, login } from './helpers'

test('anonymous visitors are sent to sign in, then back to the quoting tool', async ({ page }) => {
  await page.goto('/quotes')
  await expect(page).toHaveURL(/legacy\/login/)
  await page.locator('input[name="email"]').fill('staff@example.test')
  await page.locator('input[name="password"]').fill('password')
  await page.locator('form button, form input[type="submit"]').first().click()
  await expect(page).toHaveURL(/\/quotes$/)
})

test.describe('strangler fig: flags and rollback', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, 'staff')
  })

  test.afterEach(() => {
    artisan('flags:set', 'quotes.vue', 'on')
  })

  test('flag off serves the legacy page on the same URL, flag on brings Vue back, no deploy', async ({ page }) => {
    await page.goto('/quotes/create')
    await expect(page.locator('[data-island-state="mounted"]')).toBeVisible()

    artisan('flags:set', 'quotes.vue', 'off')
    await page.goto('/quotes/create')
    await expect(page.locator('[data-island]')).toHaveCount(0)
    await expect(page.locator('script[src*="jquery-1.12.4"]')).toHaveCount(1)

    artisan('flags:set', 'quotes.vue', 'on')
    await page.goto('/quotes/create')
    await expect(page.locator('[data-island-state="mounted"]')).toBeVisible()
  })

  test('if the island bundle fails to load, the legacy fallback link stays usable', async ({ page }) => {
    await page.route('**/build/assets/QuoteBuilder-*.js', (route) => route.abort())
    await page.goto('/quotes/create')
    await expect(page.locator('[data-island-state="failed"]')).toBeVisible()
    await expect(page.getByRole('link', { name: 'use the classic page' })).toHaveAttribute('href', '/legacy/quotes/create')
  })
})
