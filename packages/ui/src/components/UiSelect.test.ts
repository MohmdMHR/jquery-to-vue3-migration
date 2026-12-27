import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import UiSelect from './UiSelect.vue'
import { expectNoAxeViolations } from '../test/axe'

const options = [
  { value: 'SARL', label: 'SARL' },
  { value: 'SA', label: 'SA' },
  { value: 'AE', label: 'Auto-entrepreneur', disabled: true },
]

describe('UiSelect', () => {
  it('renders a placeholder and emits the chosen value', async () => {
    const { emitted } = render(UiSelect, { props: { options, placeholder: 'Choose…' }, attrs: { 'aria-label': 'Legal form' } })
    const select = screen.getByRole('combobox', { name: 'Legal form' })
    expect(screen.getByRole('option', { name: 'Choose…' })).toHaveProperty('disabled', true)
    await userEvent.selectOptions(select, 'SA')
    expect(emitted('update:modelValue')?.at(-1)).toEqual(['SA'])
  })
  it('keeps numeric values typed as numbers', async () => {
    const { emitted } = render(UiSelect, {
      props: { options: [{ value: 0, label: '0%' }, { value: 2000, label: '20%' }] },
      attrs: { 'aria-label': 'VAT' },
    })
    await userEvent.selectOptions(screen.getByRole('combobox'), '20%')
    expect(emitted('update:modelValue')?.at(-1)).toEqual([2000])
  })
  it('has no axe violations', async () => {
    const { container } = render(UiSelect, { props: { options }, attrs: { 'aria-label': 'Legal form' } })
    await expectNoAxeViolations(container)
  })
})
