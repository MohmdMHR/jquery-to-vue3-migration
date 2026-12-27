import type { Meta, StoryObj } from '@storybook/vue3-vite'
import UiStepper from './UiStepper.vue'

const steps = [
  { id: 'company', label: 'Company' },
  { id: 'contact', label: 'Contact' },
  { id: 'plan', label: 'Plan' },
  { id: 'review', label: 'Review' },
]
const meta = {
  title: 'Navigation/UiStepper',
  component: UiStepper,
  tags: ['autodocs'],
  argTypes: { current: { control: { type: 'range', min: 0, max: 3 } }, label: { control: 'text' } },
  args: { steps, current: 1, label: 'Onboarding progress' },
} satisfies Meta<typeof UiStepper>
export default meta
type Story = StoryObj<typeof meta>
export const InProgress: Story = {}
export const FirstStep: Story = { args: { current: 0 } }
export const LastStep: Story = { args: { current: 3 } }
