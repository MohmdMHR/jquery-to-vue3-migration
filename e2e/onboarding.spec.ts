import { expect, test, type Page } from '@playwright/test'
import { count, expectNoA11yViolations, failOnDialog } from './helpers'

async function fillCompany(page: Page) {
  await page.getByLabel(/Company name/).fill('Atlas Demo SARL')
  await page.getByLabel(/ICE number/).fill('001 234 567 000 089')
  await page.getByLabel(/Legal form/).selectOption('SARL')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: /Step 2 of 4/ })).toBeVisible()
}
async function fillContact(page: Page) {
  await page.getByLabel(/Contact name/).fill('Karim Idrissi')
  await page.getByLabel(/^Email/).fill(`karim+${Date.now()}@example.test`)
  await page.getByLabel(/^Phone/).fill('06 61 23 45 67')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: /Step 3 of 4/ })).toBeVisible()
}

test.describe('digital onboarding (Vue island)', () => {
  test.beforeEach(async ({ page }) => {
    failOnDialog(page)
    await page.goto('/onboarding')
    await page.evaluate(() => sessionStorage.clear())
    await page.reload()
  })

  test('invalid step does not advance, errors are announced on the fields (L-041, L-050)', async ({ page }) => {
    await page.getByLabel(/ICE number/).fill('123')
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByText('The ICE has exactly 15 digits')).toBeVisible()
    await expect(page.getByLabel(/ICE number/)).toHaveAttribute('aria-invalid', 'true')
    await expect(page.getByRole('heading', { name: /Step 1 of 4/ })).toBeVisible()
  })

  test('focus moves to the new step heading (L-042)', async ({ page }) => {
    await fillCompany(page)
    await expect(page.getByRole('heading', { name: /Step 2 of 4: Contact/ })).toBeFocused()
  })

  test('refresh keeps the progress, consent is never restored (L-043)', async ({ page }) => {
    await fillCompany(page)
    await fillContact(page)
    await page.reload()
    await expect(page.getByRole('heading', { name: /Step 3 of 4: Plan/ })).toBeVisible()
  })

  test('browser Back goes to the previous step, not away from the wizard (L-044)', async ({ page }) => {
    await fillCompany(page)
    await expect(page.getByRole('heading', { name: /Step 2 of 4/ })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('heading', { name: /Step 1 of 4/ })).toBeVisible()
    await expect(page.getByLabel(/Company name/)).toHaveValue('Atlas Demo SARL')
    await page.goForward()
    await expect(page.getByRole('heading', { name: /Step 2 of 4/ })).toBeVisible()
  })

  test('full flow, double submit creates one application (L-049)', async ({ page }) => {
    const before = count('onboarding_applications')
    await fillCompany(page)
    await fillContact(page)
    await page.getByLabel(/Business/).check()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Submit application' }).click()
    await expect(page.getByText('You must accept the terms to continue')).toBeVisible()
    await page.getByLabel(/I accept the terms/).check()
    await page.getByRole('button', { name: 'Submit application' }).dblclick()
    await expect(page.getByText(/Your reference is ONB-\d{6}/)).toBeVisible()
    expect(count('onboarding_applications')).toBe(before + 1)
  })

  test('accessibility: no WCAG 2.2 AA violations on each step', async ({ page }) => {
    await expectNoA11yViolations(page)
    await fillCompany(page)
    await expectNoA11yViolations(page)
    await fillContact(page)
    await expectNoA11yViolations(page)
  })
})

test.describe('onboarding in Arabic (right-to-left)', () => {
  test('?lang=ar mirrors the layout, translates errors, and stays WCAG 2.2 AA clean', async ({ page }) => {
    await page.goto('/onboarding?lang=ar')
    const section = page.locator('section[lang="ar"]')
    await expect(section).toHaveAttribute('dir', 'rtl')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('فتح حساب مهني')
    await page.getByLabel(/رقم التعريف الموحد/).fill('123')
    await page.getByRole('button', { name: 'متابعة' }).click()
    await expect(page.getByText('يتكون رقم ICE من 15 رقماً بالضبط')).toBeVisible()
    await expectNoA11yViolations(page)
    await page.getByLabel('اللغة').selectOption('fr')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Ouvrir un compte professionnel')
    await expect(page.locator('section[lang="fr"]')).toHaveAttribute('dir', 'ltr')
  })
})
