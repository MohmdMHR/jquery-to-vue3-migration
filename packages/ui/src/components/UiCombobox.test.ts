import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import UiCombobox from './UiCombobox.vue'
import { expectNoAxeViolations, isShown } from '../test/axe'

const options = [
  { value: 1, label: 'Atlas Négoce', description: 'Casablanca' },
  { value: 2, label: 'Bahia Services', description: 'Rabat' },
  { value: 3, label: 'Cèdre Industries', description: 'Fès' },
]

function setup(props: Record<string, unknown> = {}) {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const utils = render(UiCombobox, { props: { options, debounce: 200, ...props }, attrs: { 'aria-label': 'Customer' } })
  const input = screen.getByRole('combobox', { name: 'Customer' })
  return { user, input, ...utils }
}

describe('UiCombobox', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('debounces search: one event for fast typing, with the final query', async () => {
    const { user, input, emitted } = setup()
    await user.type(input, 'atl')
    expect(emitted('search')).toBeUndefined()
    vi.advanceTimersByTime(200)
    expect(emitted('search')).toEqual([['atl']])
  })

  it('respects minChars', async () => {
    const { user, input, emitted } = setup({ minChars: 3 })
    await user.type(input, 'at')
    vi.advanceTimersByTime(500)
    expect(emitted('search')).toBeUndefined()
  })

  it('opens with ArrowDown, moves with arrows/Home/End and selects with Enter', async () => {
    const { user, input, emitted } = setup()
    input.focus()
    await user.keyboard('{ArrowDown}')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    const active = () => document.getElementById(input.getAttribute('aria-activedescendant') ?? '')?.textContent
    expect(active()).toContain('Atlas')
    await user.keyboard('{ArrowDown}')
    expect(active()).toContain('Bahia')
    await user.keyboard('{End}')
    expect(active()).toContain('Cèdre')
    await user.keyboard('{ArrowDown}')
    expect(active()).toContain('Atlas') // wraps
    await user.keyboard('{Home}{ArrowUp}')
    expect(active()).toContain('Cèdre')
    await user.keyboard('{Enter}')
    expect(emitted('update:modelValue')?.at(-1)).toEqual([3])
    expect((input as HTMLInputElement).value).toBe('Cèdre Industries')
    expect(input.getAttribute('aria-expanded')).toBe('false')
  })

  it('Escape closes the list, a second Escape clears the value', async () => {
    const { user, input, emitted } = setup({ modelValue: 2, selectedLabel: 'Bahia Services' })
    input.focus()
    await user.keyboard('{ArrowDown}{Escape}')
    expect(input.getAttribute('aria-expanded')).toBe('false')
    await user.keyboard('{Escape}')
    expect((input as HTMLInputElement).value).toBe('')
    expect(emitted('update:modelValue')?.at(-1)).toEqual([null])
  })

  it('typing after a selection clears the selected value (no stale id)', async () => {
    const { user, input, emitted } = setup({ modelValue: 2, selectedLabel: 'Bahia Services' })
    await user.type(input, 'x')
    expect(emitted('update:modelValue')?.at(-1)).toEqual([null])
  })

  it('selects with the mouse', async () => {
    const { user, input, emitted } = setup()
    await user.type(input, 'b')
    await user.click(screen.getByRole('option', { name: /Bahia/ }))
    expect(emitted('update:modelValue')?.at(-1)).toEqual([2])
  })

  it('shows loading and empty states and announces the result count', async () => {
    const { user, input, rerender } = setup({ loading: true })
    await user.type(input, 'z')
    expect(screen.getByText('Loading…')).toBeTruthy()
    expect(input.getAttribute('aria-busy')).toBe('true')
    await rerender({ loading: false, options: [] })
    expect(screen.getByText('No results', { selector: 'li' })).toBeTruthy()
    await rerender({ options })
    expect(screen.getByText('3 results available')).toBeTruthy()
  })

  it('renders option labels as text, never HTML', async () => {
    const { user, input } = setup({ options: [{ value: 9, label: '<img src=x onerror=alert(1)>' }] })
    await user.type(input, 'i')
    expect(screen.getByRole('option').textContent).toContain('<img')
    expect(document.querySelector('img')).toBeNull()
  })

  it('has no axe violations when open', async () => {
    const { user, input, container } = setup()
    await user.type(input, 'a')
    await user.keyboard('{ArrowDown}')
    expect(isShown(screen.getByRole('listbox'))).toBe(true)
    vi.useRealTimers() // axe-core schedules its own timers
    await expectNoAxeViolations(container)
  })
})
