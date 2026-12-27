import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { defineComponent, h, ref } from 'vue'
import UiTabs from './UiTabs.vue'
import { expectNoAxeViolations, isShown } from '../test/axe'

const tabs = [
  { id: 'quotes', label: 'Quotes' },
  { id: 'profile', label: 'Profile' },
  { id: 'archived', label: 'Archived', disabled: true },
  { id: 'notifications', label: 'Notifications' },
]

const Harness = defineComponent({
  setup() {
    const active = ref('quotes')
    return () =>
      h(
        UiTabs,
        { tabs, label: 'Account', modelValue: active.value, 'onUpdate:modelValue': (v: string) => (active.value = v) },
        {
          quotes: () => 'Quotes panel',
          profile: () => 'Profile panel',
          archived: () => 'Archived panel',
          notifications: () => 'Notifications panel',
        },
      )
  },
})

describe('UiTabs', () => {
  it('uses roving tabindex: only the active tab is in the tab order', () => {
    render(Harness)
    const t = screen.getAllByRole('tab')
    expect(t.map((x) => x.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1'])
    expect(screen.getByRole('tablist', { name: 'Account' })).toBeTruthy()
  })

  it('arrow keys move and activate, skipping disabled tabs, and wrap', async () => {
    render(Harness)
    screen.getByRole('tab', { name: 'Quotes' }).focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(document.activeElement?.textContent?.trim()).toBe('Profile')
    await userEvent.keyboard('{ArrowRight}')
    expect(document.activeElement?.textContent?.trim()).toBe('Notifications')
    expect(screen.getByRole('tab', { name: 'Notifications' }).getAttribute('aria-selected')).toBe('true')
    await userEvent.keyboard('{ArrowRight}')
    expect(document.activeElement?.textContent?.trim()).toBe('Quotes')
    await userEvent.keyboard('{End}')
    expect(document.activeElement?.textContent?.trim()).toBe('Notifications')
    await userEvent.keyboard('{Home}')
    expect(document.activeElement?.textContent?.trim()).toBe('Quotes')
    await userEvent.keyboard('{ArrowLeft}')
    expect(document.activeElement?.textContent?.trim()).toBe('Notifications')
  })

  it('shows only the active panel, linked to its tab', async () => {
    render(Harness)
    await userEvent.click(screen.getByRole('tab', { name: 'Profile' }))
    const tab = screen.getByRole('tab', { name: 'Profile' })
    const panel = document.getElementById(tab.getAttribute('aria-controls') ?? '') as HTMLElement
    expect(panel.getAttribute('role')).toBe('tabpanel')
    expect(panel.getAttribute('aria-labelledby')).toBe(tab.id)
    expect(isShown(panel)).toBe(true)
    expect(isShown(screen.getByText('Quotes panel'))).toBe(false)
  })

  it('has no axe violations', async () => {
    const { container } = render(Harness)
    await expectNoAxeViolations(container)
  })
})
