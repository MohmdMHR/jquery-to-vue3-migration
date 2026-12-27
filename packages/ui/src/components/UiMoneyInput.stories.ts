import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import UiMoneyInput from './UiMoneyInput.vue'
import UiFormField from './UiFormField.vue'

const meta = {
  title: 'Forms/UiMoneyInput',
  component: UiMoneyInput,
  tags: ['autodocs'],
  argTypes: {
    modelValue: { control: 'number', description: 'Minor units (centimes). 123450 = 1.234,50 MAD' },
    allowNegative: { control: 'boolean' },
    max: { control: 'number' },
    currency: { control: 'text' },
  },
  args: { modelValue: 123450, currency: 'MAD', allowNegative: false },
  parameters: {
    docs: {
      description: {
        component:
          'Takes and emits integer centimes and displays "1.234,50". Parses "1234.5", "1.234,50", "1 234,50" and "1,234.50" with string maths, so "1.15" is 115 centimes, not 114.99.',
      },
    },
  },
  render: (args) => ({
    components: { UiMoneyInput, UiFormField },
    setup: () => {
      const value = ref(args.modelValue ?? null)
      const error = ref<string | null>(null)
      return { args, value, error }
    },
    template: `<div class="max-w-xs"><UiFormField label="Unit price" :error="error ? 'Enter a valid amount (' + error + ')' : null" v-slot="{ id, describedBy, invalid }">
      <UiMoneyInput :id="id" v-bind="args" v-model="value" :described-by="describedBy" :invalid="invalid" @error="error = $event" />
    </UiFormField><p class="mt-2 text-sm text-ink-600">Model value (centimes): <code>{{ value }}</code></p></div>`,
  }),
} satisfies Meta<typeof UiMoneyInput>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Empty: Story = { args: { modelValue: null } }
export const WithMax: Story = { args: { modelValue: 5000, max: 10000 } }
