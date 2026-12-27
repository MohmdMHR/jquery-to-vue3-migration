import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import UiTabs from './UiTabs.vue'

const tabs = [
  { id: 'quotes', label: 'My quotes' },
  { id: 'profile', label: 'Profile' },
  { id: 'invoices', label: 'Invoices', disabled: true },
  { id: 'notifications', label: 'Notifications' },
]
const meta = {
  title: 'Navigation/UiTabs',
  component: UiTabs,
  tags: ['autodocs'],
  args: { tabs, label: 'Customer portal', modelValue: 'quotes' },
  render: (args) => ({
    components: { UiTabs },
    setup: () => ({ args, active: ref(args.modelValue) }),
    template: `<UiTabs v-bind="args" v-model="active">
      <template #quotes>Your quotes appear here.</template>
      <template #profile>Edit your contact details.</template>
      <template #invoices>Coming soon.</template>
      <template #notifications>No new notifications.</template>
    </UiTabs>`,
  }),
} satisfies Meta<typeof UiTabs>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const StartOnProfile: Story = { args: { modelValue: 'profile' } }
