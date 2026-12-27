import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import UiFormField from './UiFormField.vue'
import UiInput from './UiInput.vue'

const meta = {
  title: 'Forms/UiFormField',
  component: UiFormField,
  tags: ['autodocs'],
  argTypes: { label: { control: 'text' }, hint: { control: 'text' }, error: { control: 'text' }, required: { control: 'boolean' } },
  args: { label: 'Email', hint: 'We send the quote to this address', error: null, required: true },
  render: (args) => ({
    components: { UiFormField, UiInput },
    setup: () => ({ args, value: ref('') }),
    template: `<UiFormField v-bind="args" v-slot="{ id, describedBy, invalid }">
      <UiInput :id="id" v-model="value" type="email" autocomplete="email" :described-by="describedBy" :invalid="invalid" />
    </UiFormField>`,
  }),
} satisfies Meta<typeof UiFormField>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const WithError: Story = { args: { error: 'Enter a valid email address, e.g. name@company.ma' } }
export const Optional: Story = { args: { required: false, hint: undefined, label: 'Company website' } }
