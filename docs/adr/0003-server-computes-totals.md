# 0003 · The server recomputes every total

**Decision:** the client sends customer, product ids, quantities and discounts. The server looks up prices and VAT and computes the totals. Client totals are display only.

**Problem.** The legacy API stored whatever totals the browser posted (L-014). Anyone with devtools could set their own price.

| Option | For | Against |
|---|---|---|
| Trust the client (legacy) | Simple | Not safe |
| Client computes, server validates | One place of truth on screen | Two implementations that must agree to the centime |
| Server computes, client previews (chosen) | Safe; the preview uses the same rules | Same two implementations, so they are pinned by shared fixtures |

**Consequences.** `StoreQuoteRequest` refuses price fields inside lines; `QuoteCalculator` (PHP) and `computeQuoteTotals` (TS) run the same fixture file in CI.
