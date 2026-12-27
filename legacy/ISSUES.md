# Legacy issue catalogue

The legacy app (`/legacy/*` routes) is demo code written to look like a 2014-2016 jQuery + Blade codebase that several developers grew over time. Every problem below was **planted on purpose** and is marked in the code with its ID (`grep -rn "L-012"`). Fixes live in the Vue rebuild, never in place, with one set of exceptions: the security containment from the hardening rounds (route gates, session-bound confirmation, rate limits, escaped customer fields, login input handling, L-058 to L-060), so a rollback never reopens those holes. See `docs/issue-map.md` for how each one is fixed and which test proves it.

Paths are relative to `legacy/`. `assets/` = `public/legacy-assets/`. Systems: **Q** quoting tool, **P** customer portal, **O** onboarding, **All** cross-cutting.

| ID | Category | Problem | Where | System |
|---|---|---|---|---|
| L-001 | State | Global state on `window` (`QUOTE_STATE`, `VAT_RATE`, `SORT_DIR`, `APP_USER`, `CUSTOMER`) | `assets/js/quote-calc.js:21`, `resources/views/legacy/quotes/create.blade.php:70`, `layout.blade.php:14` | All |
| L-002 | Money | Money handled as floats (`parseFloat`, decimal strings from the server) | `assets/js/quote-calc.js#parseMoney`, `Legacy/QuoteController.php#ajaxProductPrice` | Q |
| L-003 | Money | `toFixed(2)` at every step: double rounding, `1.005` becomes `1.00`, line strings parsed back and summed as floats | `assets/js/quote-calc.js#calcLineTotal`, `#calcQuoteTotals` | Q |
| L-004 | Money | Quote discount taken off the amount including VAT, so the VAT line no longer matches the discounted net | `assets/js/quote-calc.js#calcQuoteTotals` (line 51) | Q |
| L-005 | Money | VAT hard-coded to 20 %, product rates 0/7/10/14 % ignored (client and server) | `assets/js/quote-calc.js:18`, `Legacy/QuoteController.php#ajaxStore` | Q |
| L-006 | Validation | Negative and fractional quantities accepted and saved | `assets/js/quote-calc.js#calcLineTotal`, `Legacy/QuoteController.php#ajaxStore` | Q |
| L-007 | Validation | Line discount not clamped: 150 % gives a negative line total | `assets/js/quote-calc.js#calcLineTotal` | Q |
| L-008 | State | DOM is the source of truth: lines and totals read back from inputs, totals posted from readonly inputs | `assets/js/quote-create.js#readLines`, `#recalc` | Q |
| L-009 | Async | Customer autocomplete race: one request per key, never aborted, out-of-order answers overwrite newer ones | `assets/js/jquery.autocomplete-lite.js:19` | Q |
| L-010 | Performance | N+1 HTTP: one price request per line, `refreshPrices()` fires one per row | `assets/js/quote-create.js#loadPrice`, `#refreshPrices` | Q |
| L-011 | Performance | N+1 SQL: customer looked up per quote row, quote COUNT per customer | `Legacy/QuoteController.php#ajaxList`, `#ajaxCustomers`, `quotes/index.blade.php:33` | Q |
| L-012 | Security | XSS: user and DB content injected with `.html()` / string concatenation (seeded demo payload in product SKU-0030) | `assets/js/quote-create.js#loadPrice`, `#quickProduct`, `jquery.autocomplete-lite.js:24`, `quotes/index.blade.php:56` | Q |
| L-013 | Async | No double-submit guard: a double click saves two quotes | `assets/js/quote-create.js#saveQuote` | Q |
| L-014 | Security | Server trusts totals computed in the browser and stores them as is | `Legacy/QuoteController.php#ajaxStore`, `assets/js/quote-create.js#saveQuote` | Q |
| L-015 | Security | Mass assignment from `$request->all()` with no validation (quick product create) | `Legacy/QuoteController.php#ajaxStoreProduct` | Q |
| L-016 | Performance | Inline `onclick` sort downloads every quote and redraws the whole table on each click | `quotes/index.blade.php:21`, `Legacy/QuoteController.php#ajaxList` | Q |
| L-017 | Dependencies | Two jQuery versions on one page (1.12.4 then 3.7.1); plugin bound to the first, CSRF setup duplicated | `quotes/create.blade.php:67,76`, `assets/js/quote-create.js:3` | Q |
| L-018 | Dependencies | Homemade plugin uses APIs removed in jQuery 3 (`.size()`, `.andSelf()`, `.bind`) | `assets/js/jquery.autocomplete-lite.js:27,30` | Q |
| L-019 | Security | Unescaped `{!! json_encode() !!}` in inline scripts (`JSON_UNESCAPED_SLASHES` allows breaking out of `<script>`), whole model dumped to the page | `quotes/create.blade.php:68`, `portal/index.blade.php:62` | Q, P |
| L-020 | Consistency | Magic status strings: `Draft` saved, `draft` on first render, `DRAFT` after sort, the filter matches one form only | `Legacy/QuoteController.php:100,145`, `quotes/index.blade.php:64` | Q |
| L-021 | CSS | Id selectors and `!important` layers in the main stylesheet | `assets/css/legacy.css:15` | All |
| L-022 | HTML | Invalid HTML: cloned template row duplicates ids, unclosed `<p>` | `quotes/create.blade.php:24,56`, `assets/js/quote-create.js#addLine` | Q |
| L-023 | Accessibility | Inputs with no label (placeholder only), checkbox text not a label | `quotes/create.blade.php:12`, `portal/login.blade.php:9`, `onboarding/index.blade.php:45` | All |
| L-024 | Accessibility | `<div onclick>` used as buttons and as plan picker: not focusable, no keyboard | `quotes/create.blade.php:39`, `portal/index.blade.php:33`, `assets/js/onboarding.js#renderPlans` | All |
| L-025 | Data | Quote reference built from `COUNT()+1`: concurrent saves collide on the unique index (500) | `Legacy/QuoteController.php#ajaxStore` | Q |
| L-026 | Errors | AJAX failures ignored (no `.fail()`), errors returned as HTTP 200 | `assets/js/quote-create.js#saveQuote`, `Legacy/QuoteController.php#ajaxStore` | Q |
| L-027 | Architecture | Auth check copy-pasted in every action instead of middleware | `Legacy/PortalController.php:49,61,88` | P |
| L-028 | Validation | Client phone regex accepts `06 12 34 56 78`, server only `+2126XXXXXXXX`: user sees a server error after a "valid" form | `assets/js/portal.js#saveProfile`, `Legacy/PortalController.php#ajaxUpdateProfile` | P |
| L-029 | Validation | Email format checked only in the browser; server checks presence only, no uniqueness (duplicate gives a SQL 500) | `assets/js/portal.js:41`, `Legacy/PortalController.php:70` | P |
| L-030 | Memory | Event handlers re-bound on every tab switch and per cloned row, never removed: one click saves N times (see the on-page counter) | `assets/js/portal.js#bindPanel`, `assets/js/quote-create.js#addLine` | P, Q |
| L-031 | Accessibility | Tabs are `<div>`s: no `tablist`/`tab`/`tabpanel` roles, click only, no arrow keys | `portal/index.blade.php:17`, `assets/js/portal.js:83` | P |
| L-032 | Duplication | Notifications widget copy-pasted twice with drift (header and sidebar versions) | `assets/js/portal.js#loadNotificationsHeader`, `#loadNotificationsSidebar` | P |
| L-033 | Accessibility | Profile form fields have no labels | `portal/index.blade.php:27` | P |
| L-034 | HTML | Duplicate id `notifications`, `<div>` in `<span>`, nested `<a>`, `<p>` in `<a>`, unclosed `<p>` | `portal/index.blade.php:14,27,52,54` | P |
| L-035 | CSS | `!important` war between `portal.css` and `legacy.css` | `assets/css/portal.css:3` | P |
| L-036 | Security | XSS: server builds HTML with the company name, page injects it with `.html()` | `Legacy/PortalController.php#ajaxNotifications`, `assets/js/portal.js:62,74` | P |
| L-037 | Memory | `setInterval` polling added on each tab visit and never cleared | `assets/js/portal.js:27,89` | P |
| L-038 | Accessibility | Save result not announced (no `aria-live`), no focus feedback | `portal/index.blade.php:26` | P |
| L-039 | Security | Login reveals whether an email has an account, no throttling | `Legacy/PortalController.php#login`, `routes/web.php:39` | P |
| L-040 | State | Wizard state on `window.ONBOARDING` | `assets/js/onboarding.js:3` | O |
| L-041 | Consistency | Magic step names: `step_company` vs `company`, so steps 1 and 3 are never validated | `assets/js/onboarding.js:9,42` | O |
| L-042 | Accessibility | No focus management on step change: focus stays on a hidden button | `assets/js/onboarding.js#showStep` | O |
| L-043 | UX | Page refresh loses the whole wizard | `assets/js/onboarding.js:3` | O |
| L-044 | UX | No history integration: browser Back leaves the wizard | `assets/js/onboarding.js#nextStep` | O |
| L-045 | Validation | ICE (15 digits) checked only in the browser; server stores anything | `assets/js/onboarding.js:50`, `Legacy/OnboardingController.php#ajaxSubmit` | O |
| L-046 | Async | Callback pyramid of 4 nested `$.ajax` calls, inner errors swallowed | `assets/js/onboarding.js#submitOnboarding` | O |
| L-047 | Security | XSS: confirmation and review built as HTML from user input | `Legacy/OnboardingController.php#ajaxConfirmation`, `assets/js/onboarding.js:87,110` | O |
| L-048 | Validation | Terms acceptance only checked client-side (and that check never runs, see L-041); server stores `0` | `assets/js/onboarding.js:55`, `Legacy/OnboardingController.php:46` | O |
| L-049 | Async | No double-submit guard on the final submit | `assets/js/onboarding.js#submitOnboarding` | O |
| L-050 | Accessibility | Errors shown in red only, no `aria-invalid`/`aria-describedby`, step indicator not announced, low-contrast hint text | `onboarding/index.blade.php:8`, `assets/css/legacy.css:41`, `assets/js/onboarding.js#nextStep` | O, P |
| L-051 | Security | Config injected unescaped into an inline script | `onboarding/index.blade.php:60` | O |
| L-052 | Quality | No automated tests for any front-end behaviour (only a page smoke test) | `tests/Feature/LegacyPagesTest.php` | All |
| L-053 | Performance | Render-blocking scripts in `<head>`, no bundling or minification of app code | `resources/views/legacy/layout.blade.php:9` | All |
| L-054 | Dependencies | jQuery 1.12.4 is end of life with known CVEs (CVE-2015-9251, CVE-2019-11358, CVE-2020-11022/11023) | `resources/views/legacy/layout.blade.php:10` | All |
| L-055 | Duplication | Three different money formatters (`formatMoney`, `formatDH`, `planPrice`) | `assets/js/quote-calc.js#formatMoney`, `assets/js/portal.js:6`, `assets/js/onboarding.js:12` | All |
| L-056 | Accessibility | Focus outline removed globally (`*:focus { outline: none !important }`) | `assets/css/legacy.css:20` | All |
| L-057 | Money | Found by the characterisation tests, not planted: `parseMoney('1.234,50')` returns `1.234` (fr-MA thousand separator read as a decimal point) | `assets/js/quote-calc.js#parseMoney` | Q |
| L-058 | Security | Found in hardening round 14, not planted: the wizard's duplicate checks tell any visitor whether a company or an email has applied (the submit is chained through them, so they stay open, now rate limited) | `Legacy/OnboardingController.php#ajaxCheckEmail`, `#ajaxCheckCompany` | O |
| L-059 | Security | Found in hardening round 14, not planted: no access control on the legacy routes: any visitor could list every quote with customer names, write a quote, or open the portal pages as staff | `routes/web.php` (legacy group), `Legacy/QuoteController.php`, `Legacy/PortalController.php` | Q, P |
| L-060 | Security | Found in hardening round 14, not planted: the confirmation endpoint returned any application by its guessable id (contact name, company) | `Legacy/OnboardingController.php#ajaxConfirmation` | O |

**Count by category:** Accessibility 8 · Security 11 · Validation 6 · Money 5 · Async 4 · State 3 · Performance 4 · Dependencies 3 · Memory 2 · Duplication 2 · HTML 2 · CSS 2 · Consistency 2 · Data 1 · Errors 1 · Architecture 1 · UX 2 · Quality 1 = **60** (56 planted, plus L-057 found by the characterisation tests and L-058 to L-060 found in hardening round 14).

## Reproduce

```bash
cd legacy && php artisan migrate:fresh --seed && php artisan serve
```

- Quoting: sign in at `/legacy/login` as `staff@example.test` / `password` (local demo account), then `/legacy/quotes/create`. Pick product **SKU-0030** to see L-012 fire (a harmless alert). Double-click *Enregistrer* to get two quotes (L-013).
- Portal: `/legacy/login` with the **local demo account** `portal@example.test` / `password` (seeded, fictional). Switch tabs a few times, then save: the counter shows the piled-up handlers and the request fires several times (L-030). Enter `06 12 34 56 78`: the browser accepts it, the server rejects it (L-028).
- Onboarding: `/legacy/onboarding`. Press *Suivant* with an empty form: step 1 is not validated (L-041). Refresh mid-wizard: everything is lost (L-043).
