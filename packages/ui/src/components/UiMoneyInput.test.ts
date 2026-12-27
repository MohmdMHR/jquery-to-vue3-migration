import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import UiMoneyInput from './UiMoneyInput.vue'
import { expectNoAxeViolations } from '../test/axe'

const S = '.'

describe('UiMoneyInput', () => {
  it('shows minor units formatted fr-MA style (1.234,50)', () => {
    render(UiMoneyInput, { props: { modelValue: 123450 }, attrs: { 'aria-label': 'Unit price' } })
    expect((screen.getByRole('textbox') as HTMLInputElement).value).toBe(`1${S}234,50`)
  })

  it('emits exact integer centimes on blur (no float drift)', async () => {
    const { emitted } = render(UiMoneyInput, { attrs: { 'aria-label': 'Unit price' } })
    const input = screen.getByRole('textbox') as HTMLInputElement
    await userEvent.type(input, '1.15')
    await userEvent.tab()
    expect(emitted('update:modelValue')?.at(-1)).toEqual([115])
    expect(input.value).toBe('1,15')
  })

  it('commits on Enter too', async () => {
    const { emitted } = render(UiMoneyInput, { attrs: { 'aria-label': 'Unit price' } })
    await userEvent.type(screen.getByRole('textbox'), '1 234,5{Enter}')
    expect(emitted('update:modelValue')?.at(-1)).toEqual([123450])
  })

  it('rejects negative amounts and garbage: error fires and the model becomes null (never a stale amount)', async () => {
    const { emitted } = render(UiMoneyInput, { props: { modelValue: 500 }, attrs: { 'aria-label': 'Unit price' } })
    const input = screen.getByRole('textbox')
    await userEvent.clear(input)
    await userEvent.type(input, '-5')
    await userEvent.tab()
    expect(emitted('error')?.at(-1)).toEqual(['negative'])
    expect(emitted('update:modelValue')?.at(-1)).toEqual([null])
    expect(input.getAttribute('aria-invalid')).toBe('true')
  })

  it('enforces max', async () => {
    const { emitted } = render(UiMoneyInput, { props: { max: 10000 }, attrs: { 'aria-label': 'Discount' } })
    await userEvent.type(screen.getByRole('textbox'), '100,01')
    await userEvent.tab()
    expect(emitted('error')?.at(-1)).toEqual(['too_high'])
  })

  it('announces the currency through aria-describedby and uses a decimal keyboard', () => {
    render(UiMoneyInput, { props: { describedBy: 'hint' }, attrs: { 'aria-label': 'Price' } })
    const input = screen.getByRole('textbox')
    expect(input.getAttribute('inputmode')).toBe('decimal')
    const ids = (input.getAttribute('aria-describedby') ?? '').split(' ')
    expect(ids[0]).toBe('hint')
    expect(document.getElementById(ids[1] ?? '')?.textContent).toBe('MAD')
  })

  it('has no axe violations', async () => {
    const { container } = render(UiMoneyInput, { props: { modelValue: 1000 }, attrs: { 'aria-label': 'Price' } })
    await expectNoAxeViolations(container)
  })
})
