import type { Meta, StoryObj } from '@storybook/vue3-vite'
import UiToast from './UiToast.vue'
import UiButton from './UiButton.vue'
import { useToast } from '../composables/useToast'

const meta = {
  title: 'Feedback/UiToast',
  component: UiToast,
  tags: ['autodocs'],
  argTypes: { closeLabel: { control: 'text' } },
  parameters: {
    docs: {
      description: {
        component:
          'Mount `<UiToast />` once; call `useToast().success()/error()/show()`. Info and success use a polite live region and leave after 5 s (paused on hover/focus); errors are assertive and stay until closed.',
      },
    },
  },
  render: () => ({
    components: { UiToast, UiButton },
    setup: () => ({ toast: useToast() }),
    template: `<div class="flex gap-2">
      <UiButton @click="toast.success('Quote Q-2026-0042 saved')">Success</UiButton>
      <UiButton variant="secondary" @click="toast.show('Draft autosaved')">Info</UiButton>
      <UiButton variant="danger" @click="toast.error('Network error: nothing was saved. Try again.')">Error</UiButton>
    </div><UiToast />`,
  }),
} satisfies Meta<typeof UiToast>
export default meta
type Story = StoryObj<typeof meta>
export const Playground: Story = {}
