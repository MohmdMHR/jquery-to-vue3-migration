import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import UiCombobox from './UiCombobox.vue'
import UiFormField from './UiFormField.vue'

const customers = [
  { value: 1, label: 'Atlas Négoce', description: 'Casablanca' },
  { value: 2, label: 'Bahia Services', description: 'Rabat' },
  { value: 3, label: 'Cèdre Industries', description: 'Fès' },
  { value: 4, label: 'Dune Logistique', description: 'Agadir' },
  { value: 5, label: 'Essaouira Textile', description: 'Essaouira' },
]

const meta = {
  title: 'Forms/UiCombobox',
  component: UiCombobox,
  tags: ['autodocs'],
  argTypes: {
    loading: { control: 'boolean' },
    debounce: { control: 'number' },
    minChars: { control: 'number' },
    emptyText: { control: 'text' },
  },
  args: { options: customers, loading: false, debounce: 250, minChars: 1, modelValue: null },
  parameters: {
    docs: {
      description: {
        component:
          'APG editable combobox. Emits a debounced `search`; the caller fetches, drops stale responses (AbortController or request id) and passes fresh `options`.',
      },
    },
  },
} satisfies Meta<typeof UiCombobox>
export default meta
type Story = StoryObj<typeof meta>

export const AsyncSearch: Story = {
  render: (args) => ({
    components: { UiCombobox, UiFormField },
    setup() {
      const value = ref<number | null>(null)
      const options = ref(customers)
      const loading = ref(false)
      let latest = 0
      function onSearch(q: string) {
        const id = ++latest
        loading.value = true
        // Random latency: answers arrive out of order. Only the latest request wins.
        setTimeout(() => {
          if (id !== latest) return
          options.value = customers.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()))
          loading.value = false
        }, 150 + Math.random() * 600)
      }
      return { args, value, options, loading, onSearch }
    },
    template: `<div class="max-w-sm"><UiFormField label="Customer" hint="Type to search" v-slot="{ id, describedBy }">
      <UiCombobox :id="id" v-bind="args" v-model="value" :options="options" :loading="loading" :described-by="describedBy" @search="onSearch" />
    </UiFormField><p class="mt-2 text-sm text-ink-600">Selected id: {{ value ?? 'none' }}</p></div>`,
  }),
}
export const Loading: Story = {
  args: { loading: true },
  render: (args) => ({ components: { UiCombobox }, setup: () => ({ args }), template: '<div class="max-w-sm"><UiCombobox v-bind="args" aria-label="Customer" /></div>' }),
}
export const NoResults: Story = {
  args: { options: [], emptyText: 'No customer matches' },
  render: (args) => ({ components: { UiCombobox }, setup: () => ({ args }), template: '<div class="max-w-sm"><UiCombobox v-bind="args" aria-label="Customer" /></div>' }),
}
