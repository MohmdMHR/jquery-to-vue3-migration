# Architecture decisions

**In short:** each file records one decision: the problem, the options I weighed, what I chose and what it costs. They are short on purpose: read the title and the "Decision" line first.

| # | Decision | Status |
|---|---|---|
| [0001](0001-strangler-fig-islands.md) | Migrate page by page with Vue islands inside Blade, not a big-bang SPA rewrite | Accepted |
| [0002](0002-integer-money.md) | Money as integer minor units, rates as basis points, one rounding rule | Accepted |
| [0003](0003-server-computes-totals.md) | The server recomputes every total; the client sends ids and quantities | Accepted |
| [0004](0004-idempotency-keys.md) | Idempotency-Key on every create request | Accepted |
| [0005](0005-feature-flags-pennant.md) | Global feature flags with Laravel Pennant for cutover and rollback | Accepted |
| [0006](0006-openapi-contract-first.md) | OpenAPI contract first, TypeScript types generated, shared fixtures | Accepted |
| [0007](0007-composables-and-pinia.md) | Logic in plain composables, thin Pinia stores, one Pinia per island | Accepted |
| [0008](0008-component-library-first.md) | Build the accessible component library before the pages | Accepted |

New decision? Copy the shortest one, keep it under a page, link it from the PR that implements it.
