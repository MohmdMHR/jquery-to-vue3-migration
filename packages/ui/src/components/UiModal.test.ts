import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { defineComponent, h, nextTick, ref } from 'vue'
import UiModal from './UiModal.vue'
import { expectNoAxeViolations } from '../test/axe'

function harness(persistent = false) {
  return defineComponent({
    setup() {
      const open = ref(false)
      return () => [
        h('button', { type: 'button', onClick: () => (open.value = true) }, 'Delete quote'),
        h(
          UiModal,
          {
            open: open.value,
            'onUpdate:open': (v: boolean) => (open.value = v),
            title: 'Delete this quote?',
            description: 'This cannot be undone.',
            persistent,
          },
          {
            default: () => h('button', { type: 'button' }, 'Confirm'),
            footer: () => h('button', { type: 'button', onClick: () => (open.value = false) }, 'Cancel'),
          },
        ),
      ]
    },
  })
}

const flush = async () => {
  await nextTick()
  await nextTick()
}

describe('UiModal', () => {
  it('opens as a labelled dialog and moves focus inside', async () => {
    render(harness())
    await userEvent.click(screen.getByRole('button', { name: 'Delete quote' }))
    await flush()
    const dialog = document.querySelector('dialog') as HTMLDialogElement
    expect(dialog.hasAttribute('open')).toBe(true)
    expect(document.getElementById(dialog.getAttribute('aria-labelledby') ?? '')?.textContent).toBe('Delete this quote?')
    expect(document.getElementById(dialog.getAttribute('aria-describedby') ?? '')?.textContent).toBe('This cannot be undone.')
    expect(document.activeElement?.textContent).toBe('Confirm')
  })

  it('closes on Escape and returns focus to the opener', async () => {
    render(harness())
    const opener = screen.getByRole('button', { name: 'Delete quote' })
    await userEvent.click(opener)
    await flush()
    await userEvent.keyboard('{Escape}')
    await flush()
    expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(false)
    expect(document.activeElement).toBe(opener)
  })

  it('closes with the labelled close button', async () => {
    render(harness())
    await userEvent.click(screen.getByRole('button', { name: 'Delete quote' }))
    await flush()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await flush()
    expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(false)
  })

  it('persistent mode ignores Escape and hides the close button', async () => {
    render(harness(true))
    await userEvent.click(screen.getByRole('button', { name: 'Delete quote' }))
    await flush()
    await userEvent.keyboard('{Escape}')
    await flush()
    expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(true)
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
  })

  it('has no axe violations when open', async () => {
    const { container } = render(harness())
    await userEvent.click(screen.getByRole('button', { name: 'Delete quote' }))
    await flush()
    await expectNoAxeViolations(container)
  })
})
