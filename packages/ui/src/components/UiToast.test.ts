import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/vue'
import { nextTick } from 'vue'
import UiToast from './UiToast.vue'
import { useToast } from '../composables/useToast'
import { expectNoAxeViolations } from '../test/axe'

describe('UiToast + useToast', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => {
    useToast().clear()
    vi.useRealTimers()
  })

  it('keeps both live regions in the DOM before any toast exists', () => {
    render(UiToast)
    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite')
    expect(screen.getByRole('alert').getAttribute('aria-live')).toBe('assertive')
  })

  it('puts success in the polite region and errors in the assertive one', async () => {
    render(UiToast)
    const toast = useToast()
    toast.success('Quote saved')
    toast.error('Network error, nothing was saved')
    await nextTick()
    expect(screen.getByRole('status').textContent).toContain('Quote saved')
    expect(screen.getByRole('alert').textContent).toContain('Network error')
  })

  it('auto-dismisses info after 5 s but keeps errors until closed', async () => {
    render(UiToast)
    const toast = useToast()
    toast.success('Saved')
    toast.error('Failed')
    vi.advanceTimersByTime(5001)
    await nextTick()
    expect(screen.queryByText('Saved')).toBeNull()
    expect(screen.getByText('Failed')).toBeTruthy()
  })

  it('pauses the timer while hovered', async () => {
    render(UiToast)
    const toast = useToast()
    const id = toast.success('Saved')
    vi.advanceTimersByTime(3000)
    toast.pause(id)
    vi.advanceTimersByTime(10_000)
    await nextTick()
    expect(screen.getByText('Saved')).toBeTruthy()
    toast.resume(id)
    vi.advanceTimersByTime(2001)
    await nextTick()
    expect(screen.queryByText('Saved')).toBeNull()
  })

  it('can be dismissed with its labelled button', async () => {
    render(UiToast)
    useToast().error('Failed')
    await nextTick()
    screen.getByRole('button', { name: 'Dismiss notification' }).click()
    await nextTick()
    expect(screen.queryByText('Failed')).toBeNull()
  })

  it('has no axe violations', async () => {
    const { container } = render(UiToast)
    useToast().success('Saved')
    await nextTick()
    vi.useRealTimers()
    await expectNoAxeViolations(container)
  })
})
