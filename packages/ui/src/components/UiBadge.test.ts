import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import UiBadge from './UiBadge.vue'
import { expectNoAxeViolations } from '../test/axe'

describe('UiBadge', () => {
  it('renders its text with the tone classes', () => {
    render(UiBadge, { props: { tone: 'success' }, slots: { default: 'Accepted' } })
    expect(screen.getByText('Accepted').className).toContain('text-success-800')
  })
  it('has no axe violations', async () => {
    const { container } = render(UiBadge, { slots: { default: 'Draft' } })
    await expectNoAxeViolations(container)
  })
})
