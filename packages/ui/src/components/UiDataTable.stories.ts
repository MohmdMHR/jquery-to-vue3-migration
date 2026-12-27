import type { Meta, StoryObj } from '@storybook/vue3-vite'
import { ref } from 'vue'
import UiDataTable from './UiDataTable.vue'
import UiBadge from './UiBadge.vue'
import { formatMoney } from '../lib/money-format'

type Quote = { id: number; reference: string; customer: string; status: 'draft' | 'sent' | 'accepted'; total: number }
const statuses = ['draft', 'sent', 'accepted'] as const
const makeRows = (n: number): Quote[] =>
  Array.from({ length: n }, (_, i) => ({
    id: i + 1,
    reference: `Q-2026-${String(i + 1).padStart(4, '0')}`,
    customer: ['Atlas Négoce', 'Bahia Services', 'Cèdre Industries'][i % 3] ?? '',
    status: statuses[i % 3] ?? 'draft',
    total: ((i * 7919) % 500000) + 1000,
  }))
const columns = [
  { key: 'reference', label: 'Reference', sortable: true },
  { key: 'customer', label: 'Customer', sortable: true },
  { key: 'status', label: 'Status' },
  { key: 'total', label: 'Total (incl. VAT)', sortable: true, align: 'right' as const, format: (r: Quote) => formatMoney(r.total) },
]

const meta = {
  title: 'Data/UiDataTable',
  component: UiDataTable,
  tags: ['autodocs'],
  argTypes: { pageSize: { control: 'number' }, loading: { control: 'boolean' }, captionHidden: { control: 'boolean' } },
  args: { rows: makeRows(57), columns, caption: 'Recent quotes', rowKey: 'id', pageSize: 10 },
  render: (args) => ({
    components: { UiDataTable, UiBadge },
    setup: () => ({ args, sort: ref(null), page: ref(1) }),
    template: `<UiDataTable v-bind="args" v-model:sort="sort" v-model:page="page">
      <template #cell-status="{ value }"><UiBadge :tone="value === 'accepted' ? 'success' : value === 'sent' ? 'info' : 'neutral'">{{ value }}</UiBadge></template>
    </UiDataTable>`,
  }),
} satisfies Meta<typeof UiDataTable>
export default meta
type Story = StoryObj<typeof meta>
export const Default: Story = {}
export const TenThousandRows: Story = { args: { rows: makeRows(10_000), caption: '10 000 quotes (client-side pagination)', pageSize: 25 } }
export const Empty: Story = { args: { rows: [], emptyText: 'No quotes yet. Create your first quote.' } }
