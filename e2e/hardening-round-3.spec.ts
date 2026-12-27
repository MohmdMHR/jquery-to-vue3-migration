import { expect, test } from '@playwright/test'
import { failOnDialog, login } from './helpers'

test.describe('hardening round 3 (E2E)', () => {
  test('R3-09 keyboard: removing a quote line with Enter drops focus to <body> (WCAG 2.4.3, the user is lost)', async ({ page }) => {
    failOnDialog(page)
    await login(page, 'staff')
    await page.goto('/quotes/create')
    await expect(page.getByRole('heading', { name: 'New quote' })).toBeVisible()

    await page.getByRole('button', { name: 'Add line' }).press('Enter')
    await page.getByRole('button', { name: 'Add line' }).press('Enter')
    await expect(page.getByRole('button', { name: /^Remove line/ })).toHaveCount(3)

    await page.getByRole('button', { name: 'Remove line 2' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: /^Remove line/ })).toHaveCount(2)

    // focus must land somewhere meaningful inside the form (next line, previous line or the list), not on <body>
    const focused = await page.evaluate(() => (document.activeElement === document.body || document.activeElement === null ? 'BODY' : document.activeElement.tagName))
    expect(focused).not.toBe('BODY')
  })
})
