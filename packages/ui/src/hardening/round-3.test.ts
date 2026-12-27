import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import UiTabs from '../components/UiTabs.vue'
import UiMoneyInput from '../components/UiMoneyInput.vue'
import { expectNoAxeViolations } from '../test/axe'

describe('hardening round 3: @demo/ui', () => {
  it('R3-02 UiTabs: a tab id with a space ("Nice to have", used by the showcase page) produces broken aria-controls / aria-labelledby IDREFs', async () => {
    const { container } = render(UiTabs, {
      props: { modelValue: 'Nice to have', label: 'Requirement groups', tabs: [{ id: 'Core', label: 'Core' }, { id: 'Nice to have', label: 'Nice to have' }] },
      slots: { Core: '<p>core</p>', 'Nice to have': '<p>nice</p>' },
    })
    const tab = screen.getByRole('tab', { name: 'Nice to have' })
    // aria-controls is an ID *list*: every token must name an element, and it must be the panel
    const tokens = (tab.getAttribute('aria-controls') ?? '').split(/\s+/)
    expect(tokens).toHaveLength(1)
    expect(document.getElementById(tokens[0] ?? '')?.getAttribute('role')).toBe('tabpanel')
    await expectNoAxeViolations(container)
  })

  it('R3-06 UiMoneyInput: after an invalid entry the parent cannot clear the field (form reset to null keeps the stale text and aria-invalid)', async () => {
    const user = userEvent.setup()
    // a real parent with v-model and a "Start over" button that resets the amount
    // fix: a v-model watcher cannot see null -> null, so the documented way to reset is the exposed reset()
    const Parent = defineComponent(() => {
      const amount = ref<number | null>(50000)
      const field = ref<{ reset: (v?: number | null) => void } | null>(null)
      return () => [
        h(UiMoneyInput, { ref: field, modelValue: amount.value, 'onUpdate:modelValue': (v: number | null) => (amount.value = v), 'aria-label': 'Unit price' }),
        h('button', { type: 'button', onClick: () => { amount.value = null; field.value?.reset() } }, 'Start over'),
      ]
    })
    render(Parent)
    const input = screen.getByRole('textbox') as HTMLInputElement
    await user.clear(input)
    await user.type(input, '12,3456') // too many decimals: the model becomes null (R2-UI-02 contract)
    await user.tab()
    expect(input.getAttribute('aria-invalid')).toBe('true')
    await user.click(screen.getByRole('button', { name: 'Start over' }))
    // "a value set by the parent wins": the reset must clear the field and its error
    expect(input.value).toBe('')
    expect(input.getAttribute('aria-invalid')).toBeNull()
  })
})
