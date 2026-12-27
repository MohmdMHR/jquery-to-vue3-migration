import type { Meta, StoryObj } from '@storybook/vue3-vite'
import UiDisclosure from './UiDisclosure.vue'

const meta = {
  title: 'Display/UiDisclosure',
  component: UiDisclosure,
  tags: ['autodocs'],
  argTypes: { label: { control: 'text' }, open: { control: 'boolean' } },
  args: { label: 'How totals are rounded', open: false },
  render: (args) => ({
    components: { UiDisclosure },
    setup: () => ({ args }),
    template: '<UiDisclosure v-bind="args">Half away from zero, once per step: line discount, quote discount, then VAT per rate group.</UiDisclosure>',
  }),
} satisfies Meta<typeof UiDisclosure>
export default meta
type Story = StoryObj<typeof meta>
export const Closed: Story = {}
export const Open: Story = { args: { open: true } }
