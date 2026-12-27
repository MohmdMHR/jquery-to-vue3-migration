import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import UiInput from './UiInput.vue'
import { expectNoAxeViolations } from '../test/axe'

describe('UiInput', () => {
  it('supports v-model', async () => {
    const { emitted } = render(UiInput, { attrs: { 'aria-label': 'Name' } })
    await userEvent.type(screen.getByRole('textbox', { name: 'Name' }), 'Sara')
    expect(emitted('update:modelValue')?.at(-1)).toEqual(['Sara'])
  })
  it('passes attributes through to the input', () => {
    render(UiInput, { props: { type: 'email' }, attrs: { 'aria-label': 'Email', autocomplete: 'email', required: true } })
    const input = screen.getByRole('textbox', { name: 'Email' })
    expect(input.getAttribute('autocomplete')).toBe('email')
    expect(input.hasAttribute('required')).toBe(true)
  })
  it('stores hostile text as plain value (no HTML injection)', async () => {
    render(UiInput, { attrs: { 'aria-label': 'Name' } })
    const input = screen.getByRole('textbox') as HTMLInputElement
    await userEvent.type(input, '<img src=x onerror=alert(1)>')
    expect(input.value).toBe('<img src=x onerror=alert(1)>')
    expect(document.querySelector('img')).toBeNull()
  })
  it('has no axe violations', async () => {
    const { container } = render(UiInput, { props: { invalid: true }, attrs: { 'aria-label': 'Name' } })
    await expectNoAxeViolations(container)
  })
})

describe('UiInput type=number (regression: Vue v-model casts number inputs)', () => {
  it('always emits a string, even for type="number"', async () => {
    const { emitted } = render(UiInput, { props: { type: 'number' }, attrs: { 'aria-label': 'Qty' } })
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Qty' }), '7')
    expect(emitted('update:modelValue')?.at(-1)).toEqual(['7'])
  })
})
