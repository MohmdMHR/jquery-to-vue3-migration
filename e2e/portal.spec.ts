import { expect, test } from '@playwright/test'
import { expectNoA11yViolations, failOnDialog, login } from './helpers'

test.describe('customer portal (Vue island)', () => {
  test.beforeEach(async ({ page }) => {
    failOnDialog(page)
    await login(page)
    await page.goto('/portal')
    await expect(page.getByRole('heading', { name: 'Customer portal' })).toBeVisible()
  })

  test('tabs follow the APG pattern: arrow keys move between tabs', async ({ page }) => {
    const profile = page.getByRole('tab', { name: 'Profile' })
    await profile.focus()
    await page.keyboard.press('ArrowRight')
    await expect(page.getByRole('tab', { name: 'My quotes' })).toHaveAttribute('aria-selected', 'true')
    await expect(page.getByRole('tabpanel')).toContainText(/Q-\d{4}-\d{4}|no quotes/)
  })

  test('same phone rule on client and server (L-028): the friendly format is accepted and saved as E.164', async ({ page }) => {
    await page.getByLabel(/Phone/).fill('0612345')
    await page.getByRole('button', { name: 'Save profile' }).click()
    await expect(page.getByText(/Enter a Moroccan number/)).toBeVisible()
    await expect(page.getByLabel(/Phone/)).toHaveAttribute('aria-invalid', 'true')

    await page.getByLabel(/Phone/).fill('06 12 34 56 78')
    await page.getByRole('button', { name: 'Save profile' }).click()
    await expect(page.getByText('Profile saved.')).toBeVisible()
    await page.reload()
    await expect(page.getByLabel(/Phone/)).toHaveValue('+212612345678')
  })

  test('hostile name is stored and shown as text', async ({ page }) => {
    await page.getByLabel(/Full name/).fill('<img src=x onerror=alert(1)>')
    await page.getByRole('button', { name: 'Save profile' }).click()
    await expect(page.getByText('Profile saved.')).toBeVisible()
    await page.reload()
    await expect(page.getByLabel(/Full name/)).toHaveValue('<img src=x onerror=alert(1)>')
    await expect(page.locator('main img')).toHaveCount(0)
  })

  test('accessibility: no WCAG 2.2 AA violations', async ({ page }) => {
    await expectNoA11yViolations(page)
  })
})
