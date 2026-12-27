import { describe, expect, it } from 'vitest'
import { createQuoteBuilder } from '@/contexts/quoting/application/quote-builder'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'
import { ApiFailure } from '@/shared/api/http'
import type { QuoteGateway } from '@/contexts/quoting/application/ports'
import { customers, products } from '../fixtures/catalogue'

describe('hardening round 9: app', () => {
  it('R9-02 quote builder: a 422 that arrives after the user removed a line is applied by position to the lines as they are NOW, so the error lands on a different line (R4-02 says server errors are stale after any edit; only the success path checks the edit version, R1-12)', async () => {
    const base = createInMemoryQuoteGateway({ customers, products })
    let rejectSave: (e: unknown) => void = () => {}
    const gateway: QuoteGateway = {
      ...base,
      createQuote: () => new Promise((_resolve, reject) => { rejectSave = reject }),
    }
    let k = 0
    const builder = createQuoteBuilder(gateway, { newKey: () => `key-${++k}` })
    await builder.loadProducts()
    builder.selectCustomer(customers[0]!)
    builder.addLine(10) // line 1: Consulting day
    builder.addLine(11) // line 2: Training seat  <- the server will refuse this one
    builder.addLine(12) // line 3: Printed manual

    const pending = builder.save()
    // while the request is in flight the user removes line 1; "Printed manual" is now at index 1
    builder.removeLine(builder.lines.value[0]!.uid)

    const reason = 'This product has an unsupported VAT rate and cannot be quoted.'
    rejectSave(new ApiFailure({ kind: 'validation', status: 422, message: reason, fields: { 'lines.1.product_id': [reason] } }))
    await pending

    // the UI (QuoteBuilder.vue lineError) highlights fieldErrors["lines.<index>.*"] on the line at that index today
    const highlighted = builder.lines.value[1]
    const flagged = Object.keys(builder.fieldErrors.value).some((key) => key.startsWith('lines.1.'))
    expect(
      flagged && highlighted?.productId === 12,
      'the error for "Training seat" is shown on "Printed manual", which the server never refused',
    ).toBe(false)
  })
})
