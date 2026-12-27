# Ticket: filter the quote list by status

> Illustrative ticket for a mid-level developer ("Sara"), written the way I would write it.

**Outcome.** Sales staff can show only *draft*, *sent* or *accepted* quotes in the quote list, so they can chase the quotes still waiting for an answer.

**Why now.** Staff scroll through every quote to find the open ones; the legacy page could not filter at all (it downloaded everything, L-016).

## Acceptance criteria

1. A "Status" filter above the quote list offers *All*, *Draft*, *Sent*, *Accepted*.
2. Choosing a status shows only those quotes, **across all pages** (not only the page on screen), and goes back to page 1.
3. The filter works with search and sorting at the same time.
4. Reloading the page or sharing the URL keeps the filter.
5. Keyboard and screen reader: the filter has a visible label; the result count is announced.
6. An unknown status in the URL is ignored, not a server error.

## Scope

- In: API query parameter, contract, list UI, tests.
- Out: saved filters, multi-select.

## Where to look

| What | Where |
|---|---|
| The contract (start here) | `contracts/openapi.yaml` → `listQuotes` |
| The endpoint | `legacy/app/Http/Controllers/Api/V1/QuoteController.php@index` |
| The list logic | `app/src/contexts/quoting/application/quote-list.ts` (+ its test) |
| The screen | `app/src/contexts/quoting/ui/QuoteList.vue`, `UiSelect` from `@demo/ui` |
| How we add an endpoint parameter | [api-workflow.md](../api-workflow.md) |

## Done means

The [definition of done](../team-delegation.md#definition-of-done): contract updated and types regenerated, unit test for the list logic, PHP feature test for the parameter (incl. an invalid value), E2E step in `e2e/quoting.spec.ts`, axe clean, PR under ~400 lines.

**Pairing:** I pair with you for the first 30 minutes on the contract change, then you drive. Ask early; a question at hour one saves a rewrite at hour six.
