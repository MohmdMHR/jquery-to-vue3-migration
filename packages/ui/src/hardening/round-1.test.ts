import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { nextTick } from 'vue'
import UiCombobox from '../components/UiCombobox.vue'
import UiToast from '../components/UiToast.vue'
import { useToast } from '../composables/useToast'
import { parseMoneyInput } from '../lib/money-format'

const options = [
  { value: 1, label: 'Atlas Négoce' },
  { value: 2, label: 'Bahia Services' },
  { value: 3, label: 'Cèdre Industries' },
]

describe('hardening round 1: @demo/ui', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    useToast().clear()
    vi.useRealTimers()
  })

  it('R1-16 UiCombobox: while loading, Enter selects a hidden option and aria-activedescendant points at an element that does not exist', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const { emitted, rerender } = render(UiCombobox, { props: { options, debounce: 0 }, attrs: { 'aria-label': 'Customer' } })
    const input = screen.getByRole('combobox', { name: 'Customer' })
    await user.click(input)
    await user.keyboard('{ArrowDown}') // highlight "Atlas Négoce"
    await rerender({ options, loading: true, debounce: 0 }) // a new search starts: list shows "Loading…"

    const ref = input.getAttribute('aria-activedescendant')
    if (ref) expect(document.getElementById(ref)).not.toBeNull()
    await user.keyboard('{Enter}')
    expect(emitted('select')).toBeUndefined()
  })

  it('R1-17 UiCombobox: when results are replaced, the highlight silently moves to a different option and Enter picks it', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    const { emitted, rerender } = render(UiCombobox, { props: { options, debounce: 0 }, attrs: { 'aria-label': 'Customer' } })
    const input = screen.getByRole('combobox', { name: 'Customer' })
    await user.click(input)
    await user.keyboard('{ArrowDown}{ArrowDown}') // screen reader announced "Bahia Services"
    // late search results arrive with different customers
    await rerender({ options: [{ value: 7, label: 'Zagora Trading' }, { value: 8, label: 'Ifrane Hotels' }], debounce: 0 })
    await user.keyboard('{Enter}')
    // a customer the user never heard announced must not be chosen
    expect(emitted('select')).toBeUndefined()
  })

  it('R1-18 UiToast: the timer resumes on mouseleave although keyboard focus is still inside the toast, so it vanishes under the focus', async () => {
    render(UiToast)
    useToast().success('Quote Q-2026-0001 saved')
    await nextTick()
    const close = screen.getByRole('button', { name: 'Dismiss notification' })
    const toastEl = close.parentElement as HTMLElement
    await fireEvent.focusIn(close)
    close.focus()
    await fireEvent.mouseEnter(toastEl)
    await fireEvent.mouseLeave(toastEl) // pointer passes over and leaves, focus stays on the close button
    vi.advanceTimersByTime(10_000)
    await nextTick()
    expect(screen.queryByText('Quote Q-2026-0001 saved')).not.toBeNull()
  })

  it('R1-19 parseMoneyInput: "0,500" (half a dirham in fr-MA) is read as 500,00 MAD', () => {
    const r = parseMoneyInput('0,500')
    // a thousands group can never start with a 0 integer part: 1000x error on a money field
    expect(r.ok && r.value === 50000).toBe(false)
    expect(parseMoneyInput('0.250')).not.toEqual({ ok: true, value: 25000 })
  })
})
