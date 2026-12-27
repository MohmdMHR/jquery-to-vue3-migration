import { expect, test, type Page } from '@playwright/test'
import { login } from './helpers'

async function freshOnboarding(page: Page, query = '') {
  await page.goto(`/onboarding${query}`)
  await page.evaluate(() => sessionStorage.clear())
  await page.goto(`/onboarding${query}`)
}

async function fillCompany(page: Page) {
  await page.locator('input[autocomplete="organization"]').fill('Atlas SARL')
  await page.locator('input[inputmode="numeric"]').fill('001234567000089')
  await page.locator('form select').selectOption({ index: 1 })
  await page.locator('form button[type="submit"]').click()
  await expect(page.locator('input[type="email"]')).toBeVisible()
}

async function toPlanStep(page: Page) {
  await fillCompany(page)
  await page.locator('input[autocomplete="name"]').fill('Sara Alami')
  await page.locator('input[type="email"]').fill('sara@example.test')
  await page.locator('input[type="tel"]').fill('0612345678')
  await page.locator('form button[type="submit"]').click()
  await expect(page.locator('input[type="radio"]').first()).toBeVisible()
}

/** Focus is on a field in error, or an error was put in a live region / alert. */
const feedbackGiven = (page: Page) =>
  page.evaluate(
    () =>
      document.activeElement?.getAttribute('aria-invalid') === 'true' ||
      (document.activeElement as HTMLInputElement | null)?.type === 'radio' ||
      [...document.querySelectorAll('[role="alert"], [aria-live="assertive"], [aria-live="polite"], [role="status"]')].some((e) => (e.textContent ?? '').trim() !== ''),
  )

test.describe('hardening round 15 (UX + accessibility)', () => {
  // R15-ux-01
  test('R15-ux-01 UiTabs: the overflow-x-auto added in round 14 clips the focus ring of the tabs (and adds a 1px vertical scroll)', async ({ page }) => {
    await login(page, 'portal')
    await page.getByRole('tab', { name: 'Profile' }).focus()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.press('ArrowLeft')
    const g = await page.evaluate(() => {
      const list = document.querySelector('[role="tablist"]') as HTMLElement
      const tab = document.activeElement as HTMLElement
      const cs = getComputedStyle(tab)
      const ring = parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset)
      const l = list.getBoundingClientRect()
      const t = tab.getBoundingClientRect()
      return { clips: getComputedStyle(list).overflowY !== 'visible', ringTop: t.top - ring, listTop: l.top, ringBottom: t.bottom + ring, listBottom: l.bottom, scrollH: list.scrollHeight, clientH: list.clientHeight }
    })
    // the 1px -mb-px overhang only matters inside a scroll container (fixed: the tablist wraps, overflow visible)
    if (g.clips) expect(g.scrollH, 'the tablist scrolls vertically by 1px (-mb-px tabs inside an overflow container)').toBeLessThanOrEqual(g.clientH)
    // the 3px outline + 2px offset sticks out of the tablist box; a scroll container cuts it off
    expect(g.clips && (g.ringTop < g.listTop || g.ringBottom > g.listBottom), 'top and bottom of the focus ring are clipped by the tablist').toBe(false)
  })

  // R15-ux-02
  test('R15-ux-02 onboarding plan step: Continue without a plan leaves focus on the button and announces nothing (the radios carry no aria-invalid)', async ({ page }) => {
    await freshOnboarding(page)
    await toPlanStep(page)
    await page.locator('form button[type="submit"]').focus()
    await page.keyboard.press('Enter')
    await expect(page.getByText('Choose a plan')).toBeVisible()
    await expect.poll(() => feedbackGiven(page), { message: 'keyboard/screen-reader user gets no feedback on the plan step', timeout: 2000 }).toBe(true)
  })

  // R15-ux-03
  test('R15-ux-03 portal profile: Save with a client-side error leaves focus on the button and announces nothing (same defect as R14-ux-03)', async ({ page }) => {
    await login(page, 'portal')
    await page.getByLabel(/Phone/).fill('0612345')
    await page.getByRole('button', { name: 'Save profile' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByLabel(/Phone/)).toHaveAttribute('aria-invalid', 'true')
    await expect.poll(() => feedbackGiven(page), { message: 'focus stays on Save profile; no alert, no live text', timeout: 2000 }).toBe(true)
  })

  // R15-ux-04
  test('R15-ux-04 onboarding: a language picked on step 2 is lost after Back + reload (only the current history entry drops ?lang=)', async ({ page }) => {
    await freshOnboarding(page, '?lang=fr')
    await fillCompany(page)
    await page.getByLabel('Langue').selectOption('ar')
    await expect(page.locator('section[lang="ar"]')).toBeVisible()
    await page.goBack()
    await expect(page).toHaveURL(/step=company/)
    await page.reload()
    await expect(page.locator('section[lang="ar"]'), 'the visitor chose Arabic; Back + reload shows French again').toBeVisible()
  })

  // R15-ux-05
  test('R15-ux-05 home page at 320px: the pages table makes the whole page scroll sideways (WCAG 1.4.10 Reflow)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto('/')
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    expect(width, `page is ${width}px wide at a 320px viewport`).toBeLessThanOrEqual(320)
  })

  // R15-ux-06
  test('R15-ux-06 onboarding: every new step opens with all its fields already in error ("Required", aria-invalid) before the user typed anything', async ({ page }) => {
    await freshOnboarding(page, '?lang=en')
    await fillCompany(page)
    await expect(page.getByRole('heading', { name: 'Step 2 of 4: Contact' })).toBeFocused()
    await expect(page.locator('form [aria-invalid="true"]'), 'contact fields are red on arrival').toHaveCount(0)
    await expect(page.getByText('Required', { exact: true }), '"Required" shown under untouched fields').toHaveCount(0) // exact: the sr-only "(required)" label text is not an error
  })

  // R15-ux-07
  test('R15-ux-07 Arabic review step: the ICE value sits at the far left while every other value is on the right (dir=ltr + text-start)', async ({ page }) => {
    await freshOnboarding(page, '?lang=ar')
    await toPlanStep(page)
    await page.locator('input[type="radio"]').first().check()
    await page.locator('form button[type="submit"]').click()
    const dds = page.locator('dl dd')
    await expect(dds).toHaveCount(4)
    const rights = await dds.evaluateAll((els) =>
      els.map((el) => {
        const r = document.createRange()
        r.selectNodeContents(el)
        return Math.round(r.getBoundingClientRect().right)
      }),
    )
    expect(rights[1], `ICE text ends at x=${rights[1]}, the other values at x=${rights[0]}`).toBe(rights[0])
  })
})
