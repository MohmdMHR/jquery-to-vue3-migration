import type { Meta, StoryObj } from '@storybook/vue3-vite'
import UiBadge from './UiBadge.vue'

const meta = {
  title: 'Display/UiBadge',
  component: UiBadge,
  tags: ['autodocs'],
  argTypes: { tone: { control: 'select', options: ['neutral', 'info', 'success', 'warning', 'danger'] } },
  args: { tone: 'neutral' },
  render: (args) => ({ components: { UiBadge }, setup: () => ({ args }), template: '<UiBadge v-bind="args">Draft</UiBadge>' }),
} satisfies Meta<typeof UiBadge>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const QuoteStatuses: Story = {
  render: () => ({
    components: { UiBadge },
    template: '<div class="flex gap-2"><UiBadge>Draft</UiBadge><UiBadge tone="info">Sent</UiBadge><UiBadge tone="success">Accepted</UiBadge><UiBadge tone="danger">Rejected</UiBadge></div>',
  }),
}
