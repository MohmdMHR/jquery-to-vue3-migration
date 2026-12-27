# Review: "Add status filter to quote list" (first attempt)

> Illustrative developer and first draft; the final version is real code in this repo (see the end). Sara's first pull request for [the ticket](first-ticket.md). The diff is shortened to the parts the review discusses.

## The diff (shortened)

```diff
--- a/app/src/contexts/quoting/ui/QuoteList.vue
+++ b/app/src/contexts/quoting/ui/QuoteList.vue
+const status = ref('all')
+const visibleRows = computed(() =>
+  status.value === 'all'
+    ? list.result.value?.data ?? []
+    : (list.result.value?.data ?? []).filter((q) => q.status === status.value),
+)
 ...
+<select v-model="status" class="border p-2">
+  <option value="all">All</option>
+  <option value="draft">Draft</option>
+  <option value="Sent">Sent</option>
+  <option value="accepted">Accepted</option>
+</select>
-<UiDataTable :rows="list.result.value?.data ?? []" ...
+<UiDataTable :rows="visibleRows" ...
```

## My comments

**Overall:** thank you, the UI part is clean and the PR is small, which made it easy to review. Two things block the merge; the rest is learning.

| # | Label | Where | Comment |
|---|---|---|---|
| 1 | **must** | `visibleRows` | This filters only the 20 quotes on the current page. With 45 quotes, choosing *Accepted* can show an empty table while accepted quotes sit on page 2 (criterion 2). Filtering belongs on the server: add a `status` query parameter to `listQuotes` in the contract first, then to `QuoteController@index`, then pass it from `quote-list.ts`. Let's do the contract part together (30 min). |
| 2 | **must** | `value="Sent"` | Capital S: the API returns `sent`, so this option never matches. This is exactly the legacy bug L-020 (three spellings of one status). Use the generated type `Schemas['QuoteStatus']` and build the options from one list, so a typo becomes a compile error instead of a silent bug. |
| 3 | **should** | `<select>` | No label, so a screen reader announces "combo box" and nothing else (criterion 5). Use `UiFormField` + `UiSelect` from the library: label, focus ring and error wiring come for free, and the style matches. |
| 4 | **should** | — | No test. The behaviour that matters (status sent to the API, page reset to 1, latest response wins) lives in `quote-list.ts`, which already has an in-memory gateway test you can copy. Test first next time: it would have caught comment 1. |
| 5 | **should** | `status` ref | Reloading loses the filter (criterion 4). Keep it in the URL query (`?status=sent`) and read it on mount. |
| 6 | **nit** | `class="border p-2"` | Not needed once you use `UiSelect`; in general prefer the tokens (`border-border`) over raw utilities. |
| 7 | **praise** | PR size | 60 lines, one concern, clear title. Keep doing this. |

## Pairing session (30 minutes)

- Sara drove. We opened `contracts/openapi.yaml`, added `status` (enum `draft | sent | accepted`) to `listQuotes`, regenerated the types (`pnpm --filter @demo/app gen:api`), typed the options list as `Schemas['QuoteStatus'][]`, and watched `'Sent'` turn into a type error. That landed comment 2 better than any explanation.
- She wrote the failing PHP test first (`?status=sent` returns only sent quotes; `?status=pending` returns 422), then the `Rule::in` validation and the `where` clause.
- I asked one question per step instead of giving answers: "what happens on page 2?", "what does the API return for an unknown value?".

## What the merged version changed

| Before | After |
|---|---|
| Client-side filter on one page | `status` query parameter, validated with `Rule::in(['draft','sent','accepted'])`, filtered in SQL |
| Hand-typed option values | Options in one list typed against the generated `QuoteStatus` type |
| Bare `<select>` | `UiFormField` + `UiSelect`, labelled; result count announced through a live region |
| No tests | Unit test (`quote-list.test.ts`), PHP feature test incl. invalid value, one E2E step |
| Filter lost on reload | Kept in `?status=`; unknown values ignored |

**The merged version is in this repo:** `status` in `contracts/openapi.yaml` (`listQuotes`), `QuoteController@index`, `quote-list.ts` (+ test), `QuoteList.vue`, the PHP test `test_list_filters_by_status_across_all_pages_and_refuses_unknown_values` and the E2E step "status filter covers every page".

**Follow-up for the team:** if comment 2 comes up again, it becomes a lint rule (no status string literals outside the generated type). Repeated review comments turn into tooling, not reminders.
