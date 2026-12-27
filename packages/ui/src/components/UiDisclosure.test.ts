import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import UiDisclosure from './UiDisclosure.vue'
import { expectNoAxeViolations, isShown } from '../test/axe'

describe('UiDisclosure', () => {
  it('toggles with the keyboard and reflects aria-expanded', async () => {
    render(UiDisclosure, { props: { label: 'Show details' }, slots: { default: 'Hidden detail' } })
    const button = screen.getByRole('button', { name: 'Show details' })
    expect(button.getAttribute('aria-expanded')).toBe('false')
    expect(isShown(screen.getByText('Hidden detail'))).toBe(false)
    button.focus()
    await userEvent.keyboard('{Enter}')
    expect(button.getAttribute('aria-expanded')).toBe('true')
    expect(isShown(screen.getByText('Hidden detail'))).toBe(true)
    expect(document.getElementById(button.getAttribute('aria-controls') ?? '')?.textContent).toContain('Hidden detail')
  })
  it('has no axe violations', async () => {
    const { container } = render(UiDisclosure, { props: { label: 'More', open: true }, slots: { default: 'x' } })
    await expectNoAxeViolations(container)
  })
})
