import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import UiMoneyInput from '../components/UiMoneyInput.vue'

describe('hardening round 2: @demo/ui', () => {
  it('R2-UI-01 UiMoneyInput: a value set by the parent while the field has focus is overwritten by the stale text on blur', async () => {
    const user = userEvent.setup()
    const { emitted, rerender } = render(UiMoneyInput, { props: { modelValue: 50000 }, attrs: { 'aria-label': 'Unit price' } })
    const input = screen.getByRole('textbox') as HTMLInputElement
    await user.click(input) // focus, no edit
    // the parent changes the amount (e.g. "Start over" / a server reload sets it to empty)
    await rerender({ modelValue: null })
    await user.tab() // blur: the field still shows "500,00" and commits it back
    const last = emitted('update:modelValue')?.at(-1) as unknown[] | undefined
    // the parent's null must survive, and the field must not show the old amount
    expect(last === undefined || last[0] === null).toBe(true)
    expect(input.value).toBe('')
  })

  it('R2-UI-02 UiMoneyInput: after the user types an invalid amount, v-model still holds the previous amount (a form that submits v-model sends a value the user replaced)', async () => {
    const user = userEvent.setup()
    const { emitted } = render(UiMoneyInput, { props: { modelValue: 50000 }, attrs: { 'aria-label': 'Unit price' } })
    const input = screen.getByRole('textbox') as HTMLInputElement
    await user.clear(input)
    await user.type(input, '1.234,567') // meant 1 234,57 MAD; too many decimals
    await user.tab()
    expect(input.value).toBe('1.234,567') // the screen shows the new (invalid) text...
    // ...so the model must not keep claiming 500,00 MAD: it must be cleared (null) so nothing stale is submitted
    expect(emitted('update:modelValue')?.at(-1)).toEqual([null])
  })
})
