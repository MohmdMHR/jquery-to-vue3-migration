import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import UiButton from './UiButton.vue'
import { expectNoAxeViolations } from '../test/axe'

describe('UiButton', () => {
  it('defaults to type="button" so it never submits a form by accident', () => {
    render(UiButton, { slots: { default: 'Save' } })
    expect(screen.getByRole('button', { name: 'Save' })).toHaveProperty('type', 'button')
  })

  it('emits click when pressed with the keyboard', async () => {
    const { emitted } = render(UiButton, { slots: { default: 'Save' } })
    screen.getByRole('button').focus()
    await userEvent.keyboard('{Enter}')
    await userEvent.keyboard(' ')
    expect(emitted('click')).toHaveLength(2)
  })

  it('ignores clicks while loading (double-submit guard) but stays focusable', async () => {
    const { emitted } = render(UiButton, { props: { loading: true }, slots: { default: 'Save' } })
    const button = screen.getByRole('button', { name: 'Save' })
    await userEvent.click(button)
    await userEvent.dblClick(button)
    expect(emitted('click')).toBeUndefined()
    expect(button.getAttribute('aria-busy')).toBe('true')
    expect(button.getAttribute('aria-disabled')).toBe('true')
    button.focus()
    expect(document.activeElement).toBe(button)
  })

  it('does not emit when disabled', async () => {
    const { emitted } = render(UiButton, { props: { disabled: true }, slots: { default: 'Save' } })
    await userEvent.click(screen.getByRole('button'))
    expect(emitted('click')).toBeUndefined()
  })

  it('has no axe violations', async () => {
    const { container } = render(UiButton, { props: { loading: true }, slots: { default: 'Save' } })
    await expectNoAxeViolations(container)
  })
})
