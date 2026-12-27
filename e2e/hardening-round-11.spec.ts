import { expect, test, type Page } from '@playwright/test'

/**
 * docs/local-setup.md Options C (LAMP) and D (WAMP) serve the app at http://demo.test.
 * That origin is not a secure context (only https, localhost and 127.0.0.1 are), so the
 * browser does not expose crypto.randomUUID there. Chrome is pointed at the same E2E
 * server under the documented host name.
 */
const DOC_HOST = 'http://demo.test:8010'
test.use({ launchOptions: { args: ['--host-resolver-rules=MAP demo.test 127.0.0.1'] } })

async function fillToReview(page: Page) {
  await page.getByLabel(/Company name/).fill('Atlas Demo SARL')
  await page.getByLabel(/ICE number/).fill('001 234 567 000 089')
  await page.getByLabel(/Legal form/).selectOption('SARL')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel(/Contact name/).fill('Karim Idrissi')
  await page.getByLabel(/^Email/).fill(`karim+r11${Date.now()}@example.test`)
  await page.getByLabel(/^Phone/).fill('06 61 23 45 67')
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel(/Business/).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByLabel(/I accept the terms/).check()
}

test.describe('hardening round 11', () => {
  test('R11-01 LAMP/WAMP (http://demo.test): crypto.randomUUID does not exist outside a secure context, so the onboarding submit does nothing and shows no message', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.goto(`${DOC_HOST}/onboarding`)
    expect(await page.evaluate(() => ({ secure: isSecureContext, uuid: typeof crypto.randomUUID })), 'precondition: the documented origin is not a secure context').toEqual({ secure: false, uuid: 'undefined' })
    await page.evaluate(() => sessionStorage.clear())
    await page.reload()
    await fillToReview(page)
    await page.getByRole('button', { name: 'Submit application' }).click()
    await page.waitForTimeout(3_000)
    const receipt = await page.getByText(/Your reference is ONB-\d{6}/).count()
    expect({ receipt, errors }, 'no receipt, no message on screen').toEqual({ receipt: 1, errors: [] })
  })

  test('R11-01 LAMP/WAMP (http://demo.test): the quote builder island renders blank for staff (createQuoteBuilder calls crypto.randomUUID during setup)', async ({ page }) => {
    const errors: string[] = []
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.goto(`${DOC_HOST}/legacy/login`)
    await page.locator('input[name="email"]').fill('staff@example.test')
    await page.locator('input[name="password"]').fill('password')
    await Promise.all([page.waitForURL(/quotes\/create/), page.locator('form button, form input[type="submit"]').first().click()])
    await page.waitForTimeout(3_000)
    const heading = await page.getByRole('heading', { name: 'New quote' }).count()
    expect({ heading, errors }, 'the quoting page is blank').toEqual({ heading: 1, errors: [] })
  })
})
