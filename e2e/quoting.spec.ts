import { expect, test } from '@playwright/test'
import { count, expectNoA11yViolations, failOnDialog, login, pickCustomer } from './helpers'

test.describe('sales quoting tool (Vue island)', () => {
  test.beforeEach(async ({ page }) => {
    failOnDialog(page)
    await login(page, 'staff') // the quoting tool is staff-only (hardening R1-10)
    await page.goto('/quotes/create')
    await expect(page.getByRole('heading', { name: 'New quote' })).toBeVisible()
  })

  test('keyboard only: pick a customer, add lines, totals grouped by VAT rate, save once', async ({ page }) => {
    const before = count('quotes')
    const customer = page.getByRole('combobox', { name: /Customer/ })
    await customer.focus()
    await page.keyboard.type('a')
    await expect(page.getByRole('option').first()).toBeVisible()
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('Enter')
    await expect(customer).not.toHaveValue('')

    await page.getByLabel('Product, line 1').selectOption({ label: 'Laptop 14" (SKU-0001)' })
    await page.getByLabel('Quantity, line 1').fill('2')
    await page.getByRole('button', { name: 'Add line' }).press('Enter')
    await page.getByLabel('Product, line 2').selectOption({ index: 3 })
    await expect(page.getByText(/^VAT \d+%/).first()).toBeVisible()

    const save = page.getByRole('button', { name: 'Save quote' })
    await save.dblclick()
    await expect(page.getByText(/Quote Q-\d{4}-\d{4} saved/).first()).toBeVisible()
    expect(count('quotes')).toBe(before + 1)
  })

  test('planted XSS product name is shown as text, never executed (L-012)', async ({ page }) => {
    const product = page.getByLabel('Product, line 1')
    await product.selectOption({ index: 1 })
    await expect(product.locator('option:checked')).toContainText('<img src=x')
    await expect(page.locator('main img')).toHaveCount(0)
  })

  test('response lost after the server saved: retry reuses the idempotency key, no duplicate quote', async ({ page }) => {
    const before = count('quotes')
    const keys: string[] = []
    let dropFirstResponse = true
    await page.route('**/api/v1/quotes', async (route) => {
      if (route.request().method() !== 'POST') return route.continue()
      keys.push(route.request().headers()['idempotency-key'] ?? '')
      if (dropFirstResponse) {
        dropFirstResponse = false
        await route.fetch() // the server really saves the quote...
        return route.abort('connectionreset') // ...but the browser never gets the answer
      }
      return route.continue()
    })
    await pickCustomer(page)
    await page.getByLabel('Product, line 1').selectOption({ index: 2 })
    await page.getByRole('button', { name: 'Save quote' }).click()
    await expect(page.getByRole('alert').filter({ hasText: /offline|connection/i })).toBeVisible()
    expect(count('quotes')).toBe(before + 1)

    await page.getByRole('button', { name: 'Save quote' }).click() // user retries
    await expect(page.getByText(/Quote Q-\d{4}-\d{4} saved/).first()).toBeVisible()
    expect(keys).toHaveLength(2)
    expect(keys[1]).toBe(keys[0]) // same key: the server replays instead of creating a second quote
    expect(count('quotes')).toBe(before + 1)
  })

  test('server error keeps the user data and explains what happened', async ({ page }) => {
    await page.route('**/api/v1/quotes', (route) => (route.request().method() === 'POST' ? route.fulfill({ status: 500, body: '<html>oops</html>' }) : route.continue()))
    await pickCustomer(page)
    await page.getByLabel('Product, line 1').selectOption({ index: 2 })
    await page.getByRole('button', { name: 'Save quote' }).click()
    await expect(page.getByRole('alert').filter({ hasText: 'The server had a problem' })).toBeVisible()
    await expect(page.getByText('<html>')).toHaveCount(0)
    await expect(page.getByLabel('Product, line 1')).not.toHaveValue('')
  })

  test('invalid quantities block saving with a clear message', async ({ page }) => {
    await page.getByLabel('Quantity, line 1').fill('-3')
    await expect(page.getByText('Whole number from 1 to 9999')).toBeVisible()
    await page.getByRole('button', { name: 'Save quote' }).click()
    await expect(page.getByText('Choose a customer.').first()).toBeVisible()
  })

  test('quote list: server-side search, sort and paging', async ({ page }) => {
    await page.goto('/quotes')
    const table = page.getByRole('table')
    await expect(table.locator('tbody tr')).toHaveCount(20)
    await page.getByRole('button', { name: /Total/ }).click()
    await expect(page.getByRole('columnheader', { name: /Total/ })).toHaveAttribute('aria-sort', /ascending|descending/)
    await page.getByLabel('Search quotes').fill('Q-2026-0001')
    await expect(table.locator('tbody tr')).toHaveCount(1)
  })

  test('quote list: status filter covers every page, survives a reload, and is announced', async ({ page }) => {
    await page.goto('/quotes')
    await expect(page.locator('tbody tr').first()).toBeVisible()
    await page.getByLabel('Status').selectOption('accepted')
    await expect(page).toHaveURL(/status=accepted/)
    await expect(page.locator('tbody tr').first()).toBeVisible()
    for (const badge of await page.locator('tbody tr').getByText(/^(draft|sent|accepted)$/).allTextContents()) expect(badge).toBe('accepted')
    await expect(page.locator('[aria-live="polite"]').filter({ hasText: /quotes? with status accepted/ })).toHaveCount(1)
    await page.reload()
    await expect(page.getByLabel('Status')).toHaveValue('accepted')
    await page.goto('/quotes?status=bogus')
    await expect(page.getByLabel('Status')).toHaveValue('all')
    await expect(page.locator('tbody tr').first()).toBeVisible()
    await expect(page.getByText('Could not load quotes')).toHaveCount(0)
  })

  test('accessibility: no WCAG 2.2 AA violations on builder and list', async ({ page }) => {
    await expectNoA11yViolations(page)
    await page.goto('/quotes')
    await expect(page.getByRole('table')).toBeVisible()
    await expectNoA11yViolations(page)
  })
})
