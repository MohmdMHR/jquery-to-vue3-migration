import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { artisan, login } from './helpers'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

async function freshOnboarding(page: Page, query = '') {
  await page.goto(`/onboarding${query}`)
  await page.evaluate(() => sessionStorage.clear())
  await page.goto(`/onboarding${query}`)
}

test.describe('hardening round 14 (UX + accessibility)', () => {
  // R14-ux-01
  test('R14-ux-01 French/Arabic onboarding: every required field is announced with an English "(required)" (UiFormField hard-codes it)', async ({ page }) => {
    await freshOnboarding(page, '?lang=fr')
    const company = page.locator('input[autocomplete="organization"]')
    await expect(company).toHaveAccessibleName(/Raison sociale/)
    await expect(company, 'French label read as "Raison sociale (required)"').not.toHaveAccessibleName(/required/)
    await freshOnboarding(page, '?lang=ar')
    await expect(page.locator('input[autocomplete="organization"]'), 'Arabic label read with English "(required)"').not.toHaveAccessibleName(/required/)
  })

  // R14-ux-02
  test('R14-ux-02 onboarding: a language picked in the select is lost on reload when the URL carries ?lang= (the step URL keeps the old lang)', async ({ page }) => {
    await freshOnboarding(page, '?lang=fr')
    await page.getByLabel('Langue').selectOption('ar')
    await expect(page.locator('section[lang="ar"]')).toBeVisible()
    await page.reload()
    await expect(page.locator('section[lang="ar"]'), 'the visitor chose Arabic; reload switched back to French').toBeVisible()
  })

  // R14-ux-03
  test('R14-ux-03 onboarding: Continue with errors leaves focus on the button and announces nothing (no live summary, no focus on the first invalid field)', async ({ page }) => {
    await freshOnboarding(page)
    await page.getByRole('button', { name: 'Continue' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByText('Required').first()).toBeVisible()
    // focus moves right after the errors render: poll briefly instead of reading the same frame
    await expect
      .poll(
        () =>
          page.evaluate(
            () =>
              document.activeElement?.getAttribute('aria-invalid') === 'true' ||
              [...document.querySelectorAll('[role="alert"], [aria-live="assertive"]')].some((e) => (e.textContent ?? '').trim() !== ''),
          ),
        { message: 'a keyboard/screen-reader user gets no feedback', timeout: 2000 },
      )
      .toBe(true)
  })

  // R14-ux-04
  test('R14-ux-04 portal: "Show more quotes" disappears under the keyboard after the last page; focus drops to <body>', async ({ page }) => {
    artisan('tinker', '--execute', "$c = App\\Models\\User::where('email','portal@example.test')->value('customer_id'); App\\Models\\Quote::factory()->count(55)->create(['customer_id' => $c]);")
    await login(page, 'portal')
    await page.getByRole('tab', { name: 'My quotes' }).click()
    const more = page.getByRole('button', { name: 'Show more quotes' })
    await more.focus()
    await page.keyboard.press('Enter')
    await expect(more).toHaveCount(0)
    expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BODY')
  })

  // R14-ux-05
  test('R14-ux-05 portal: dismissing the "Profile saved." toast with the keyboard drops focus to <body>', async ({ page }) => {
    await login(page, 'portal')
    await page.getByRole('button', { name: 'Save profile' }).click()
    const dismiss = page.getByRole('button', { name: 'Dismiss notification' })
    await expect(dismiss).toBeVisible()
    await dismiss.focus()
    await page.keyboard.press('Enter')
    await expect(dismiss).toHaveCount(0)
    expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe('BODY')
  })

  // R14-ux-06
  test('R14-ux-06 showcase (file://): the focused "Skip to content" link is painted under the sticky header (same z-index, header later in the DOM)', async ({ page }) => {
    await page.goto(pathToFileURL(resolve(root, 'showcase/dist/index.html')).href)
    await page.keyboard.press('Tab')
    const skip = page.getByRole('link', { name: 'Skip to content' })
    await expect(skip).toBeFocused()
    const topElement = await skip.evaluate((el) => {
      const b = el.getBoundingClientRect()
      const hit = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)
      return hit === el || el.contains(hit) ? 'skip link' : (hit?.closest('header') ? 'header' : hit?.tagName)
    })
    expect(topElement).toBe('skip link')
  })

  // R14-ux-07
  test('R14-ux-07 showcase (file://): the section links scroll their heading under the 53px sticky header (no scroll-padding-top), WCAG 2.4.11', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto(pathToFileURL(resolve(root, 'showcase/dist/index.html')).href)
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Requirements' }).click()
    await expect(page).toHaveURL(/#requirements$/)
    const { headerBottom, headingTop } = await page.evaluate(() => ({
      headerBottom: document.querySelector('header')!.getBoundingClientRect().bottom,
      headingTop: document.getElementById('h-req')!.getBoundingClientRect().top,
    }))
    expect(headingTop, `heading top ${headingTop}px is hidden under the header (bottom ${headerBottom}px)`).toBeGreaterThanOrEqual(headerBottom)
  })

  // R14-ux-08
  test('R14-ux-08 showcase (file://) at 320px: the UiTabs tablist does not wrap or scroll, so the whole page scrolls sideways (WCAG 1.4.10 Reflow)', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await page.goto(pathToFileURL(resolve(root, 'showcase/dist/index.html')).href)
    const widest = await page.evaluate(() => document.documentElement.scrollWidth)
    const culprit = await page.getByRole('tab', { name: 'Onboarding' }).evaluate((e) => Math.round(e.getBoundingClientRect().right))
    expect(widest, `page is ${widest}px wide; the last tab ends at ${culprit}px`).toBe(320)
  })
})
