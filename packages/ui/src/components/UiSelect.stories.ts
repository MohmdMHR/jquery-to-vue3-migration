import type { Meta, StoryObj } from '@storybook/vue3-vite'
import UiSelect from './UiSelect.vue'

const vat = [
  { value: 0, label: '0% (exempt)' },
  { value: 700, label: '7%' },
  { value: 1000, label: '10%' },
  { value: 1400, label: '14%' },
  { value: 2000, label: '20% (standard)' },
]
const meta = {
  title: 'Forms/UiSelect',
  component: UiSelect,
  tags: ['autodocs'],
  argTypes: { placeholder: { control: 'text' }, invalid: { control: 'boolean' } },
  args: { options: vat, placeholder: 'Choose a VAT rate', modelValue: null, invalid: false },
  render: (args) => ({ components: { UiSelect }, setup: () => ({ args }), template: '<UiSelect v-bind="args" aria-label="VAT rate" />' }),
} satisfies Meta<typeof UiSelect>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const Selected: Story = { args: { modelValue: 2000 } }
export const Invalid: Story = { args: { invalid: true } }
