import type { Meta, StoryObj } from '@storybook/vue3-vite'
import UiAlert from './UiAlert.vue'

const meta = {
  title: 'Feedback/UiAlert',
  component: UiAlert,
  tags: ['autodocs'],
  argTypes: {
    tone: { control: 'select', options: ['info', 'success', 'warning', 'danger'] },
    title: { control: 'text' },
    live: { control: 'boolean', description: 'role=alert (danger) or role=status: announce when it appears' },
  },
  args: { tone: 'info', title: 'Prices include VAT', live: false },
  render: (args) => ({ components: { UiAlert }, setup: () => ({ args }), template: '<UiAlert v-bind="args">Totals are recomputed by the server when you save.</UiAlert>' }),
} satisfies Meta<typeof UiAlert>
export default meta
type Story = StoryObj<typeof meta>
export const Info: Story = {}
export const LiveError: Story = { args: { tone: 'danger', title: 'Could not save the quote', live: true } }
export const Warning: Story = { args: { tone: 'warning', title: 'Unsaved changes' } }
