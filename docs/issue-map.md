# Issue map: every legacy problem → how it was fixed → proof

**In short:** the old code has 60 catalogued problems (3 of them found by the round-14 review). This table shows, for each one, how the new code fixes it and which test proves it. All but one are fixed; the login page (L-039) is next in the plan.

Source list: [`legacy/ISSUES.md`](../legacy/ISSUES.md). **Status**: `Fixed` (new code fixes it and a test proves it), `Fixed (migrated pages)` (gone wherever the flag is on; the legacy page keeps it until retired), `Open` (not migrated yet, with the plan).

Paths: `app/` = Vue app, `api/` = `legacy/app/Http/Controllers/Api`, `ui/` = `packages/ui/src`, `e2e/` = Playwright specs, `char` = `app/tests/characterisation/quote-calc.characterisation.test.ts`.

| ID | Problem (short) | Fix | Proof | Status |
|---|---|---|---|---|
| L-001 | Globals on `window` | State in per-island Pinia stores and composables; nothing on `window` | `app/tests/issue-map-proofs.test.ts` "L-001" (two islands, two Pinia instances, no new `window` keys) | Fixed |
| L-002 | Money as floats | Integer minor units end to end (`money.ts`, `QuoteCalculator.php`, DB `bigint`) | `money.test.ts`, `totals.test.ts`, char "L-002" | Fixed |
| L-003 | `toFixed` double rounding | One rule: round half away from zero, once per step, BigInt maths | char "L-003", `contracts/fixtures/quote-totals.json` | Fixed |
| L-004 | Discount after VAT | Quote discount allocated to lines (largest remainder) before VAT | fixture "allocated by largest remainder", char "L-004" | Fixed |
| L-005 | VAT hard-coded 20% | VAT per product rate, grouped per rate (0/7/10/14/20%) | fixture "mixed Moroccan VAT rates", char "L-005", `QuoteCalculatorTest` | Fixed |
| L-006 | Negative/fractional quantity | Domain guard + `integer:strict\|between:1,9999` | char "L-006", `QuoteApiTest::test_rejects_hostile_and_out_of_range_input` | Fixed |
| L-007 | Discount > 100% | Basis points 0..10000 on client and server | char "L-007", `QuoteApiTest` | Fixed |
| L-008 | DOM is the source of truth | State in `quote-builder.ts`; the DOM only renders it | `quote-builder.test.ts` | Fixed |
| L-009 | Autocomplete race | Latest-wins sequence + `AbortController` | `quote-builder.test.ts` "drops out-of-order customer search responses" | Fixed |
| L-010 | One price request per line | Catalogue loaded once (`GET /api/v1/products`) | `app/tests/issue-map-proofs.test.ts` "L-010" | Fixed |
| L-011 | N+1 SQL | Eager loading, flat query count | `QuoteApiTest::test_list_is_paginated_searchable_sortable_and_has_no_n_plus_1` | Fixed |
| L-012 | XSS via `.html()` | Vue text interpolation only; `vue/no-v-html` is a lint error | `e2e/quoting.spec.ts` "planted XSS…", `QuoteMailTest` | Fixed |
| L-013 | Double submit | In-flight guard + `Idempotency-Key` replay on the server | `quote-builder.test.ts` "blocks double submit", `e2e` dblclick, `QuoteApiTest` replay | Fixed |
| L-014 | Server trusts client totals | Client sends ids/quantities/discounts only; server recomputes | `QuoteApiTest::test_ignores_any_totals_or_prices_sent_by_the_client` | Fixed |
| L-015 | Mass assignment | Form Requests, `validated()`, `array:` key whitelist | `StoreQuoteRequest`, `QuoteApiTest` | Fixed |
| L-016 | Sort downloads everything | Server-side paging, sorting, search | `quote-list.test.ts`, `e2e` "quote list" | Fixed |
| L-017 | Two jQuery versions | Migrated pages load no jQuery | `CutoverTest` (`assertDontSee('jquery')`) | Fixed (migrated pages) |
| L-018 | Removed jQuery 3 APIs | No jQuery in new code | `CutoverTest` | Fixed (migrated pages) |
| L-019 | Unescaped `{!! json_encode !!}` | Props via an escaped `data-props` attribute, validated with Zod | `CutoverTest` portal props, `mount.test.ts` "invalid props" | Fixed |
| L-020 | Magic status strings | Closed union / enum in OpenAPI, DB and TS | `app/tests/issue-map-proofs.test.ts` "L-020" (contract, `Quote::STATUSES` and generated type agree) | Fixed |
| L-021 | Id selectors, `!important` | Tailwind tokens; no `!important` in `app/` or `ui/` | `app/tests/issue-map-proofs.test.ts` "L-021 / L-035" | Fixed |
| L-022 | Invalid HTML, duplicate ids | Generated unique ids (`useId`, per-island `idPrefix`) | unique-id check in every `e2e` accessibility scan (`expectNoA11yViolations`) | Fixed |
| L-023 | Inputs without labels | `UiFormField` always renders a `<label for>` | `ui/components/UiFormField.test.ts`, `e2e` axe | Fixed |
| L-024 | `<div onclick>` buttons | Native `<button>` (`UiButton`), radio inputs for plans | `e2e` keyboard-only quote test, axe | Fixed |
| L-025 | Reference from `COUNT()+1` | Per-year counter row locked in the save transaction; unique index + retry for numbers the legacy page writes | `Round9Test::test_r9_01_concurrent_quote_reference_collision_is_retried_not_500`, `Round14DataTest::test_r14_data_01_a_save_that_loses_the_reference_race_three_times_still_saves` | Fixed |
| L-026 | AJAX errors ignored | Typed `ApiError` union, one message per failure mode | `http.test.ts`, `e2e` "server error keeps the user data" | Fixed |
| L-027 | Auth copy-pasted | `auth:sanctum` middleware on the route group | `PortalAndOnboardingApiTest::test_portal_requires_authentication` | Fixed |
| L-028 | Client/server phone rules differ | One fixture run by Zod and by Form Requests | `validation.test.ts`, `ValidationContractTest`, `e2e/portal.spec.ts` | Fixed |
| L-029 | Email: client-only format, no uniqueness | `email:rfc` + `unique` (ignoring self) | `test_email_must_stay_unique_across_customers` | Fixed |
| L-030 | Handlers re-bound, leaking | Vue lifecycle; bridge `on()` returns an unsubscribe | `event-bridge.test.ts`, `QuoteList.vue` `onBeforeUnmount` | Fixed |
| L-031 | Div tabs | `UiTabs` (WAI-ARIA APG tabs, arrow keys) | `ui/components/UiTabs.test.ts`, `e2e/portal.spec.ts` "tabs" | Fixed |
| L-032 | Widget copy-pasted twice | One `PortalNotifications.vue` | `app/tests/issue-map-proofs.test.ts` "L-032" | Fixed |
| L-033 | Profile without labels | `UiFormField` | `e2e/portal.spec.ts` axe | Fixed |
| L-034 | Invalid portal HTML | Compiled Vue templates; axe | `e2e/portal.spec.ts` axe | Fixed |
| L-035 | `!important` war | Same as L-021 | `app/tests/issue-map-proofs.test.ts` "L-021 / L-035" | Fixed |
| L-036 | Server-built HTML notifications | JSON data, text rendering | `test_notifications_are_data_for_my_quotes_only_never_html` | Fixed |
| L-037 | `setInterval` never cleared | No polling; timers and requests disposed on unmount | `app/tests/issue-map-proofs.test.ts` "L-037", `quote-list.test.ts` | Fixed |
| L-038 | Save not announced | Live regions (`UiToast`, `UiAlert live`) | `ui/components/UiToast.test.ts`, `UiAlert.test.ts` | Fixed |
| L-039 | Login leaks emails, no throttle | Not migrated yet: login is still the legacy page | Next in the cutover plan (`docs/migration-playbook.md`, order 5) | **Open** |
| L-040 | `window.ONBOARDING` | `createOnboarding()` state | `onboarding.test.ts` | Fixed |
| L-041 | Magic step names | `STEPS` const union + one schema per step | `wizard.test.ts` | Fixed |
| L-042 | No focus management | Focus moves to the step heading | `e2e/onboarding.spec.ts` "focus moves…" | Fixed |
| L-043 | Refresh loses everything | `sessionStorage`, validated on restore, consent never restored | `wizard.test.ts`, `e2e` "refresh keeps the progress" | Fixed |
| L-044 | Back leaves the wizard | `history.pushState` per step + `popstate` | `e2e` "browser Back goes to the previous step" | Fixed |
| L-045 | ICE checked only in JS | `StoreApplicationRequest` regex + shared fixture | `ValidationContractTest` | Fixed |
| L-046 | Callback pyramid | One `async` request, typed errors | `app/tests/issue-map-proofs.test.ts` "L-046", `onboarding.test.ts` "submits once" | Fixed |
| L-047 | XSS in confirmation | Text rendering; any `alert()` fails E2E | `e2e/onboarding.spec.ts` (dialog guard) | Fixed |
| L-048 | Terms checked only on client | `accepted` + `boolean:strict` | `test_onboarding_accepted_terms_must_be_a_real_boolean` | Fixed |
| L-049 | Onboarding double submit | Guard + idempotency key that survives a refresh | `onboarding.test.ts`, `e2e` dblclick | Fixed |
| L-050 | Errors in red only | `aria-invalid` + `aria-describedby` from `UiFormField` | `e2e` "errors are announced" | Fixed |
| L-051 | Config in an unescaped inline script | No inline scripts; enforced nonce CSP on migrated pages | `CutoverTest` (CSP header, no `onclick=`) | Fixed |
| L-052 | No front-end tests | Unit, property, component, characterisation, E2E, axe | `app/tests/issue-map-proofs.test.ts` "L-052" (counts in `metrics/metrics.json`) | Fixed |
| L-053 | Render-blocking, unbundled | Vite modules, one lazy chunk per system | `app/tests/issue-map-proofs.test.ts` "L-053" | Fixed |
| L-054 | EOL jQuery with CVEs | Migrated pages ship no jQuery | `CutoverTest` | Fixed (migrated pages) |
| L-055 | Three money formatters | One `formatMoney` (TS) = `Money::format` (PHP), same output | `money.test.ts`, `QuoteMailTest::test_money_format_matches_the_frontend` | Fixed |
| L-056 | Focus outline removed | `:focus-visible` ring in the design system base layer | `app/tests/issue-map-proofs.test.ts` "L-056" | Fixed |
| L-057 | `parseMoney('1.234,50')` = 1.234 (found by tests) | `parseMoneyInput` handles fr-MA grouping | `ui/lib/money-format.test.ts` L-057 case | Fixed |
| L-058 | Legacy "who applied" lookups (found in round 14) | New flow has no lookup at all and no uniqueness rule that answers "already applied"; legacy lookups contained by the onboarding rate limit | `Round14SecurityTest::test_r14_sec_02_the_legacy_who_applied_lookup_is_rate_limited_and_the_new_flow_has_none` | Fixed (migrated pages) |
| L-059 | Legacy routes without access control (found in round 14) | API and new pages gated by `staff` / `customer`; legacy routes contained behind the same gates, so a rollback keeps them | `Round14SecurityTest` sec-01, sec-03, sec-04, `LegacyPagesTest` | Fixed |
| L-060 | Confirmation readable by guessable id (found in round 14) | New flow returns the reference in the create response only; legacy confirmation answers only for the session that submitted | `Round14SecurityTest` sec-02 (`an_application_sent_through_the_new_onboarding_api_is_not_readable_by_id_by_a_guest`) | Fixed |
