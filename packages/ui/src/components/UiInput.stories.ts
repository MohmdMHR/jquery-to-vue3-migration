import type { Meta, StoryObj } from '@storybook/vue3-vite'
import UiInput from './UiInput.vue'

const meta = {
  title: 'Forms/UiInput',
  component: UiInput,
  tags: ['autodocs'],
  argTypes: {
    type: { control: 'select', options: ['text', 'email', 'tel', 'password', 'search', 'url', 'number', 'date'] },
    invalid: { control: 'boolean' },
  },
  args: { type: 'text', invalid: false, modelValue: '' },
  parameters: { docs: { description: { component: 'Bare control. Always wrap it in `UiFormField` (or give it an aria-label) so it has a label.' } } },
  render: (args) => ({ components: { UiInput }, setup: () => ({ args }), template: '<UiInput v-bind="args" aria-label="Company name" />' }),
} satisfies Meta<typeof UiInput>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Invalid: Story = { args: { invalid: true, modelValue: 'not-an-email' } }
export const Disabled: Story = { render: () => ({ components: { UiInput }, template: '<UiInput aria-label="Reference" model-value="Q-2026-0001" disabled />' }) }
