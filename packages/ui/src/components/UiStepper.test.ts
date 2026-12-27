import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import UiStepper from './UiStepper.vue'
import { expectNoAxeViolations } from '../test/axe'

const steps = [
  { id: 'company', label: 'Company' },
  { id: 'contact', label: 'Contact' },
  { id: 'review', label: 'Review' },
]

describe('UiStepper', () => {
  it('marks only the current step with aria-current="step"', () => {
    render(UiStepper, { props: { steps, current: 1 } })
    const items = screen.getAllByRole('listitem')
    expect(items.map((li) => li.getAttribute('aria-current'))).toEqual([null, 'step', null])
    expect(items[0]?.textContent).toContain('(completed)')
    expect(items[1]?.textContent).toContain('(current step)')
  })
  it('is a labelled navigation landmark with an ordered list', () => {
    render(UiStepper, { props: { steps, current: 0, label: 'Onboarding progress' } })
    expect(screen.getByRole('navigation', { name: 'Onboarding progress' }).querySelector('ol')).not.toBeNull()
  })
  it('has no axe violations', async () => {
    const { container } = render(UiStepper, { props: { steps, current: 2 } })
    await expectNoAxeViolations(container)
  })
})
