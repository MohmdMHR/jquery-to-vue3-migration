import axe from 'axe-core'
import { expect } from 'vitest'

/**
 * Runs axe-core on a rendered component and fails the test on any violation.
 * Disabled rules (and why):
 *   - region: components are tested in isolation, outside page landmarks.
 *   - color-contrast: jsdom cannot compute rendered colours; contrast is checked
 *     on real pages by Playwright + axe and by the Storybook a11y addon.
 */
export async function expectNoAxeViolations(container: Element): Promise<void> {
  const results = await axe.run(container, {
    rules: { region: { enabled: false }, 'color-contrast': { enabled: false } },
  })
  const summary = results.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.map((n) => n.target.join(' ')).join(', ')})`)
  expect(summary).toEqual([])
}

/** True when no ancestor is hidden with v-show (display: none) or the hidden attribute. */
export function isShown(el: Element): boolean {
  return el.closest('[style*="display: none"], [hidden]') === null
}
