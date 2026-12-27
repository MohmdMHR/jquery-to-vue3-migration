import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import UiModal from './UiModal.vue'
import UiButton from './UiButton.vue'

const meta = {
  title: 'Overlays/UiModal',
  component: UiModal,
  tags: ['autodocs'],
  argTypes: { title: { control: 'text' }, description: { control: 'text' }, persistent: { control: 'boolean' } },
  args: { title: 'Send quote Q-2026-0042?', description: 'The customer receives it by email.', persistent: false },
  render: (args) => ({
    components: { UiModal, UiButton },
    setup: () => ({ args, open: ref(false) }),
    template: `<UiButton @click="open = true">Send quote</UiButton>
      <UiModal v-bind="args" v-model:open="open">
        <p>Focus moves here, the page behind is inert, Escape closes and focus returns to the button.</p>
        <template #footer><UiButton variant="secondary" @click="open = false">Cancel</UiButton><UiButton @click="open = false">Send</UiButton></template>
      </UiModal>`,
  }),
} satisfies Meta<typeof UiModal>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Persistent: Story = { args: { persistent: true, title: 'Saving…', description: 'Please wait; this closes when the save finishes.' } }
