# 0007 · Logic in composables, thin Pinia stores, one Pinia per island

**Decision:** use cases are plain functions (`createQuoteBuilder`, `createPortal`, `createOnboarding`) that receive their gateway. Pinia stores only wrap them. Each island gets its own Pinia instance.

**Problem.** Logic inside components is hard to test; one global store shared by unrelated islands couples pages by accident (legacy L-001: everything on `window`).

| Option | For | Against |
|---|---|---|
| Logic in components | Fewer files | Needs mounting to test; hard to reuse |
| Everything in Pinia stores | Devtools, shared state | Stores grow into god objects; testing needs Pinia setup |
| Composables + thin stores (chosen) | Fast unit tests with fake gateways; devtools still work | One more layer to learn |

**Consequences.** Islands never share state; they communicate through the typed event bridge. Domain code stays pure (lint-enforced).
