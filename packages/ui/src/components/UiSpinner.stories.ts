import type { Meta, StoryObj } from '@storybook/vue3-vite'
import UiSpinner from './UiSpinner.vue'

const meta = {
  title: 'Feedback/UiSpinner',
  component: UiSpinner,
  tags: ['autodocs'],
  argTypes: { size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] }, label: { control: 'text' }, decorative: { control: 'boolean' } },
  args: { size: 'md', label: 'Loading quotes' },
} satisfies Meta<typeof UiSpinner>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Large: Story = { args: { size: 'lg' } }
export const Decorative: Story = { args: { decorative: true } }
