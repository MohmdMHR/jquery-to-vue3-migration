import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import UiCombobox from '../components/UiCombobox.vue'

describe('hardening round 7: ui', () => {
  it('R7-07 UiCombobox: when the parent clears the value (v-model null, no selectedLabel), the input keeps showing the old option label', async () => {
    const user = userEvent.setup()
    const options = [{ value: 7, label: 'Salma Bennani' }]
    const { rerender } = render(UiCombobox, { props: { modelValue: null, options, debounce: 0 }, attrs: { 'aria-label': 'Customer' } })
    const input = screen.getByRole('combobox') as HTMLInputElement
    await user.type(input, 'Sal')
    await user.click(screen.getByRole('option', { name: 'Salma Bennani' }))
    // the parent stores the pick and passes its label, as QuoteBuilder does with :selected-label="customer?.name"
    await rerender({ modelValue: 7, selectedLabel: 'Salma Bennani' })
    expect(input.value).toBe('Salma Bennani')

    // the parent resets the form ("Start over"): no value, so no label
    await rerender({ modelValue: null, selectedLabel: undefined })
    expect(input.value, 'an empty value must not display a previous option').toBe('')
  })
})
