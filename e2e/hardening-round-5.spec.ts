import { expect, test, type Page } from '@playwright/test'
import { count, failOnDialog, login } from './helpers'

/** Fill the onboarding wizard up to the review screen, consent ticked. */
async function toReview(page: Page, email: string) {
  await page.goto('/onboarding')
  await page.evaluate(() => sessionStorage.clear())
  await page.reload()
  await page.getByLabel(/Company name/).fill('Atlas Demo SARL')
  await page.getByLabel(/ICE number/).fill('001234567000089')
  await page.getByLabel(/Legal form/).selectOption('SARL')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: /Step 2 of 4/ })).toBeVisible()
  await page.getByLabel(/Contact name/).fill('Karim Idrissi')
  await page.getByLabel(/^Email/).fill(email)
  await page.getByLabel(/^Phone/).fill('0661234567')
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: /Step 3 of 4/ })).toBeVisible()
  await page.getByLabel(/Business/).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: /Step 4 of 4/ })).toBeVisible()
  await page.getByLabel(/I accept the terms/).check()
}

test.describe('hardening round 5 (E2E)', () => {
  test.beforeEach(({ page }) => failOnDialog(page))

  test('R5-01 onboarding through the real API: the server 422 sends the user to the Contact step with no error shown, and Continue → Submit loops without ever saying why', async ({ page }) => {
    const before = count('onboarding_applications')
    // after the R5-02 fix client and server agree on email syntax, so the server's 422 is stubbed here
    // (e.g. a rule only the server knows); the UI under test is the real one
    await page.route('**/api/v1/onboarding/applications', (route) => route.fulfill({ status: 422, contentType: 'application/json', body: JSON.stringify({ message: 'The email field must be a valid email address.', errors: { email: ['The email field must be a valid email address.'] } }) }))
    await toReview(page, 'karim@example.test')
    const first = page.waitForResponse((r) => r.url().includes('/api/v1/onboarding/applications'))
    await page.getByRole('button', { name: 'Submit application' }).click()
    expect((await first).status()).toBe(422)

    // routed to the step that owns the field: this part works
    await expect(page.getByRole('heading', { name: /Step 2 of 4: Contact/ })).toBeVisible()
    await page.waitForTimeout(500) // let the step change settle: the message must stay, not flash
    const email = page.getByLabel(/^Email/)
    await expect(email).toHaveValue('karim@example.test')
    expect(await page.getByText('The email field must be a valid email address.').count(), 'server reason shown on the Contact step').toBe(1)
    expect(await email.getAttribute('aria-invalid')).toBe('true')

    expect(count('onboarding_applications')).toBe(before)
  })

  test('R5-06 quote list: a search longer than 100 characters (the API limit) shows "Could not load quotes: Please check the highlighted fields." with nothing highlighted', async ({ page }) => {
    await login(page, 'staff')
    await page.goto('/quotes')
    await expect(page.locator('tbody tr').first()).toBeVisible()
    const search = page.getByLabel(/Search quotes/)
    // fix: maxlength=100 on the input and the request is capped at 100 characters
    await search.fill(`Q-2026-0001 ${'x'.repeat(100)}`)
    await page.waitForTimeout(1000) // debounce + request
    expect(await page.getByText('Could not load quotes').count(), 'list error for a long search').toBe(0)
    expect(await page.getByText('Please check the highlighted fields.').count()).toBe(0)
  })
})
