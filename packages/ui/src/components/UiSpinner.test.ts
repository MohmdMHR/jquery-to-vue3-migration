import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import UiSpinner from './UiSpinner.vue'
import { expectNoAxeViolations } from '../test/axe'

describe('UiSpinner', () => {
  it('announces its label as a status', () => {
    render(UiSpinner, { props: { label: 'Loading quotes' } })
    expect(screen.getByRole('status').textContent).toContain('Loading quotes')
  })
  it('is hidden from assistive tech when decorative', () => {
    const { container } = render(UiSpinner, { props: { decorative: true } })
    expect(screen.queryByRole('status')).toBeNull()
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true')
  })
  it('has no axe violations', async () => {
    const { container } = render(UiSpinner)
    await expectNoAxeViolations(container)
  })
})
