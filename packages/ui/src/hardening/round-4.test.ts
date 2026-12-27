import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import UiMoneyInput from '../components/UiMoneyInput.vue'

describe('hardening round 4: ui', () => {
  it('R4-07 UiMoneyInput: after Enter commits, a value set by the parent while focus stays in the field is hidden, then overwritten by the old text on blur (R2-UI-01 via Enter)', async () => {
    const user = userEvent.setup()
    const { emitted, rerender } = render(UiMoneyInput, { props: { modelValue: null }, attrs: { 'aria-label': 'Unit price' } })
    const input = screen.getByRole('textbox') as HTMLInputElement
    await user.click(input)
    await user.type(input, '12,50{Enter}') // committed: model = 1250, text normalised, focus still here
    expect(emitted('update:modelValue')?.at(-1)).toEqual([1250])
    // the parent then sets another amount (e.g. "Start over", a price reloaded from the catalogue)
    await rerender({ modelValue: 99900 })
    expect(input.value).toBe('999,00') // the user must see the amount the form now holds
    const before = emitted('update:modelValue')?.length ?? 0
    await user.tab()
    // blur must not push the stale "12,50" back over the parent's value: no new emission at all
    expect(emitted('update:modelValue')?.length ?? 0).toBe(before)
  })
})
