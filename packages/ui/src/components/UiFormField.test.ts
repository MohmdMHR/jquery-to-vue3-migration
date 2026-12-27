import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import { defineComponent, h } from 'vue'
import UiFormField from './UiFormField.vue'
import UiInput from './UiInput.vue'
import { expectNoAxeViolations } from '../test/axe'

type FieldProps = { label: string; hint?: string; error?: string | null; required?: boolean }

const Field = (props: FieldProps) =>
  defineComponent({
    setup: () => () =>
      h(UiFormField, props, {
        default: (slot: { id: string; describedBy?: string; invalid: boolean }) =>
          h(UiInput, { id: slot.id, describedBy: slot.describedBy, invalid: slot.invalid }),
      }),
  })

describe('UiFormField', () => {
  it('links the label to the control', () => {
    render(Field({ label: 'Email' }))
    expect(screen.getByLabelText('Email').tagName).toBe('INPUT')
  })

  it('links hint and error through aria-describedby and marks the control invalid', () => {
    render(Field({ label: 'Phone', hint: 'Format +212 6xx xx xx xx', error: 'Phone is required', required: true }))
    const input = screen.getByLabelText(/Phone/)
    expect(input.getAttribute('aria-invalid')).toBe('true')
    const ids = (input.getAttribute('aria-describedby') ?? '').split(' ')
    const texts = ids.map((id) => document.getElementById(id)?.textContent)
    expect(texts).toEqual(['Format +212 6xx xx xx xx', 'Phone is required'])
  })

  it('tells screen readers the field is required', () => {
    render(Field({ label: 'Company', required: true }))
    expect(screen.getByText('(required)').className).toContain('sr-only')
  })

  it('has no axe violations with an error', async () => {
    const { container } = render(Field({ label: 'Email', error: 'Invalid email', hint: 'Work email' }))
    await expectNoAxeViolations(container)
  })
})
