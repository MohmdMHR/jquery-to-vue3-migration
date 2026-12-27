import type { Meta, StoryObj } from '@storybook/vue3-vite'
import UiButton from './UiButton.vue'

const meta = {
  title: 'Actions/UiButton',
  component: UiButton,
  tags: ['autodocs'],
  argTypes: {
    variant: { control: 'select', options: ['primary', 'secondary', 'danger', 'ghost'] },
    size: { control: 'inline-radio', options: ['sm', 'md', 'lg'] },
    type: { control: 'inline-radio', options: ['button', 'submit', 'reset'] },
    loading: { control: 'boolean', description: 'Blocks clicks (double-submit guard), sets aria-busy' },
    disabled: { control: 'boolean' },
    block: { control: 'boolean' },
  },
  args: { variant: 'primary', size: 'md', loading: false, disabled: false },
  render: (args) => ({ components: { UiButton }, setup: () => ({ args }), template: '<UiButton v-bind="args">Save quote</UiButton>' }),
} satisfies Meta<typeof UiButton>
export default meta
type Story = StoryObj<typeof meta>

export const Primary: Story = {}
export const Variants: Story = {
  render: () => ({
    components: { UiButton },
    template: `<div class="flex flex-wrap gap-3">
      <UiButton>Primary</UiButton><UiButton variant="secondary">Secondary</UiButton>
      <UiButton variant="danger">Delete</UiButton><UiButton variant="ghost">Ghost</UiButton></div>`,
  }),
}
export const Loading: Story = {
  args: { loading: true },
  parameters: { docs: { description: { story: 'Keeps focus, announces busy, and ignores repeated clicks: the fix for legacy double-submitted quotes.' } } },
}
export const Disabled: Story = { args: { disabled: true } }
