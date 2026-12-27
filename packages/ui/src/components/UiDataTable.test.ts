import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import UiDataTable from './UiDataTable.vue'
import { expectNoAxeViolations } from '../test/axe'

type Row = { id: number; reference: string; total: number }
const rows: Row[] = [
  { id: 1, reference: 'Q-2026-0002', total: 500 },
  { id: 2, reference: 'Q-2026-0010', total: 100 },
  { id: 3, reference: 'Q-2026-0001', total: 900 },
]
const columns = [
  { key: 'reference', label: 'Reference', sortable: true },
  { key: 'total', label: 'Total', sortable: true, align: 'right' as const, format: (r: Row) => `${r.total / 100} MAD` },
]

const bodyTexts = (col: number) =>
  screen.getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[col]?.textContent?.trim())

describe('UiDataTable', () => {
  it('has a caption as accessible name', () => {
    render(UiDataTable, { props: { rows, columns, caption: 'Quotes', rowKey: 'id' } })
    expect(screen.getByRole('table', { name: 'Quotes' })).toBeTruthy()
  })

  it('sorts with a button and exposes aria-sort', async () => {
    render(UiDataTable, { props: { rows, columns, caption: 'Quotes', rowKey: 'id' } })
    const header = screen.getByRole('columnheader', { name: /Reference/ })
    expect(header.getAttribute('aria-sort')).toBe('none')
    await userEvent.click(within(header).getByRole('button'))
    expect(header.getAttribute('aria-sort')).toBe('ascending')
    expect(bodyTexts(0)).toEqual(['Q-2026-0001', 'Q-2026-0002', 'Q-2026-0010']) // numeric-aware
    await userEvent.click(within(header).getByRole('button'))
    expect(header.getAttribute('aria-sort')).toBe('descending')
    expect(bodyTexts(0)).toEqual(['Q-2026-0010', 'Q-2026-0002', 'Q-2026-0001'])
  })

  it('sorts numbers numerically and formats as text', async () => {
    render(UiDataTable, { props: { rows, columns, caption: 'Quotes', rowKey: 'id' } })
    await userEvent.click(screen.getByRole('button', { name: /Total/ }))
    expect(bodyTexts(1)).toEqual(['1 MAD', '5 MAD', '9 MAD'])
  })

  it('paginates 10 000 rows rendering only one page', async () => {
    const many = Array.from({ length: 10_000 }, (_, i) => ({ id: i, reference: `Q-${i}`, total: i }))
    render(UiDataTable, { props: { rows: many, columns, caption: 'Big', rowKey: 'id', pageSize: 25 } })
    expect(screen.getAllByRole('row')).toHaveLength(26)
    expect(screen.getByText('Page 1 of 400')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Previous page' })).toHaveProperty('disabled', true)
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(screen.getByText('Page 2 of 400')).toBeTruthy()
    expect(bodyTexts(0)[0]).toBe('Q-25')
  })

  it('server mode: renders rows as given and emits page/sort changes', async () => {
    const { emitted } = render(UiDataTable, {
      props: { rows, columns, caption: 'Quotes', rowKey: 'id', total: 95, pageSize: 20 },
    })
    expect(screen.getByText('Page 1 of 5')).toBeTruthy()
    await userEvent.click(screen.getByRole('button', { name: 'Next page' }))
    expect(emitted('update:page')?.at(-1)).toEqual([2])
    await userEvent.click(screen.getByRole('button', { name: /Total/ }))
    expect(emitted('update:sort')?.at(-1)).toEqual([{ key: 'total', dir: 'asc' }])
    expect(bodyTexts(0)).toEqual(['Q-2026-0002', 'Q-2026-0010', 'Q-2026-0001'])
  })

  it('shows the empty state', () => {
    render(UiDataTable, { props: { rows: [], columns, caption: 'Quotes', rowKey: 'id', emptyText: 'No quotes yet' } })
    expect(screen.getByText('No quotes yet')).toBeTruthy()
  })

  it('renders cell values as text (no HTML injection)', () => {
    render(UiDataTable, {
      props: { rows: [{ id: 1, reference: '<img src=x onerror=alert(1)>', total: 1 }], columns, caption: 'Q', rowKey: 'id' },
    })
    expect(document.querySelector('td img')).toBeNull()
  })

  it('has no axe violations', async () => {
    const { container } = render(UiDataTable, { props: { rows, columns, caption: 'Quotes', rowKey: 'id', pageSize: 2 } })
    await expectNoAxeViolations(container)
  })
})
