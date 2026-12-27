import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import UiAlert from './UiAlert.vue'
import { expectNoAxeViolations } from '../test/axe'

describe('UiAlert', () => {
  it('is a static note by default (no live role)', () => {
    render(UiAlert, { props: { title: 'Heads up' }, slots: { default: 'Body' } })
    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
  })
  it('uses role=alert for live danger messages and role=status for others', () => {
    const { unmount } = render(UiAlert, { props: { tone: 'danger', live: true }, slots: { default: 'Failed' } })
    expect(screen.getByRole('alert').textContent).toContain('Failed')
    unmount()
    render(UiAlert, { props: { tone: 'success', live: true }, slots: { default: 'Saved' } })
    expect(screen.getByRole('status').textContent).toContain('Saved')
  })
  it('has no axe violations', async () => {
    const { container } = render(UiAlert, { props: { tone: 'warning', title: 'Check' }, slots: { default: 'x' } })
    await expectNoAxeViolations(container)
  })
})
