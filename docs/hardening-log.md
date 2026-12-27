# Hardening log

**In short:** after the build, fresh AI reviewer agents tried to break the code, round after round. Every real problem they found became a test first, then a fix. This log lists each one.

Method: after the first full build, each round a **fresh reviewer agent that had not written the code** tried to break it (money edge cases, hostile input, XSS, races, double submits, slow or failed network, keyboard and screen-reader use, huge data, back/refresh mid-flow, flag rollback, auth). Every break had to come as a **failing test**. I checked each one was real, fixed it, and the test now guards it. Tests per round: `app/tests/hardening/round-N.test.ts`, `packages/ui/src/hardening/round-N.test.ts`, `legacy/tests/Feature/Hardening/RoundNTest.php`.

| Round | Real defects found | Status |
|---|---|---|
| 0 (my own E2E, before the reviewers) | 4 | fixed |
| 1 | 20 | fixed |
| 2 | 15 | fixed |
| 3 | 10 | fixed |
| 4 | 7 | fixed |
| 5 | 7 | fixed |
| 6 | 8 | fixed |
| 7 | 8 | fixed |
| 8 | 4 | fixed |
| 9 | 2 | fixed |
| 10 | 6 | fixed |
| 11 | 3 | fixed |
| 12 | 2 | fixed |
| 13 | 4 | fixed |
| 14 (six reviewers in parallel) | 48 | fixed |
| 15 (six reviewers, checking round 14) | 36 | fixed |
| 16 (four reviewers, checking round 15) | 17 | fixed |
| 17 (two reviewers, checking round 16) | 12 | fixed |

## Round 0: found by my own E2E run

| # | What broke | Test | Fix |
|---|---|---|---|
| 0-1 | `UiInput type="number"`: Vue's `v-model` emitted a number though the component promises a string, so editing a quantity threw | `UiInput.test.ts` "always emits a string" | `UiInput` binds `:value`/`@input` and always emits a string |
| 0-2 | Wizard history sync was off inside islands (Vue casts a missing Boolean prop to `false`), so Back left the wizard | `e2e/onboarding.spec.ts` "browser Back…" | `withDefaults(…, { syncHistory: true })` |
| 0-3 | Quote list: resetting to page 1 on search fired an un-debounced request | `quote-list.test.ts` "debounces search…" | Page reset moved inside the debounce |
| 0-4 | Portal said "sign in again": Sanctum did not treat the served host:port as first-party | `e2e/portal.spec.ts` | `APP_URL` / `SANCTUM_STATEFUL_DOMAINS` set and documented |

## Round 1

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R1-01 | high | PHP discount allocation overflowed int64 on in-range quotes (TypeError) | Products done with bcmath in `QuoteCalculator::allocate` |
| R1-02 | high | Same overflow through `POST /quotes` → 500 | Same fix |
| R1-03 | medium | `lines` as a JSON object passed validation → 500 | `list` rule on `lines` |
| R1-04 | medium | A product with a VAT rate the domain refuses (bad legacy data) → 500; listed against the OpenAPI enum | 422 on `lines.N.product_id`; such products excluded from `GET /products` |
| R1-05 | low | `GET /customers?search[]=x` → 500 | Query validated (`string`, `max:100`, `page` integer) |
| R1-06 | medium | Reference sequence broke after `Q-YYYY-9999` (string max: "9999" > "10000") | Ordered by length, then value |
| R1-07 | medium | Onboarding reference from `max(id)+1`: a race lost the application behind a 404 | Reference derived from the inserted id; retries on collision; only a same-key race is a replay |
| R1-08 | low | `line_total_minor` stored after the quote discount, so email lines did not add up to the subtotal | Stored after the line discount (as documented in OpenAPI now) |
| R1-09 | high | Anonymous `GET /customers` exposed every email and phone | Staff-only; summary resource (id, name, company) |
| R1-10 | high | Anonymous `GET /quotes/{id}` read any customer's quote (IDOR) | Quoting API behind `auth:sanctum` + `can:staff`; quoting pages need a staff login; portal users get 403 |
| R1-11 | high | Clicking Save again after a successful save created a duplicate | Idempotency key now rotates only on an edit; the same click replays the same quote |
| R1-12 | medium | An edit made during a save showed "Saved" though the server had the old values | Edit version tracked; the user is told the change was not included |
| R1-13 | medium | Onboarding: after a lost response and an edit, every retry got 409 forever | Key stored with a payload hash; a changed application gets a new key; 409 has its own message |
| R1-14 | medium | HTTP timeout did not cover reading the body: a stalled body hung the UI | Body read raced against the same abort signal |
| R1-15 | low | Name length counted UTF-16 units (client) vs characters (server) | `charLength` by code point; astral cases added to the shared fixture |
| R1-16 | medium | Combobox: while loading, `aria-activedescendant` pointed at a missing option and Enter picked a hidden one | No active option or Enter while loading |
| R1-17 | medium | Combobox: new results silently moved the highlight to another customer | Highlight reset when options change |
| R1-18 | low | Toast: mouse leaving resumed the timer while focus was still inside (WCAG 2.2.1) | Separate hover and focus holds |
| R1-19 | medium | `parseMoneyInput('0,500')` read as 500,00 MAD (1000×) | A group can never start with 0: read as decimals → "too many decimals" |
| R1-20 | low | Portal quotes silently capped at 100 | Paginated with `meta`; "Show more quotes" in the portal |

Also fixed from the reviewer's leads (no failing test was required, but cheap and real): portable `LIKE … ESCAPE` for SQLite, island `loginUrl` refusing `//host` and `/\host`, emails stored lower-case so validation agrees with MySQL's case-insensitive unique index, 419 (CSRF) shown as "page expired" instead of "sign in again".

What the round-1 reviewer tried that held: totals with 0/200 lines and ties (BigInt side), client-sent prices or totals, strict integers, idempotency replay/409/case, sort and page abuse, portal scoping, XSS paths (island props, email, notifications, review screen), island mount failures, sessionStorage tampering, flag override in production, CSP and headers, stale list responses, modal focus return, tabs keyboard, money input separators.

## Round 2

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R2-P1 | high | Deleting a customer turned its portal users into staff ("staff" was inferred from "no customer") | Explicit `is_staff` flag (not mass-assignable); portal logins cascade-delete with their customer |
| R2-P6 | high | My R1-01 fix used bcmath, which the Docker image did not install: every `POST /quotes` would 500 in Docker | `bcmath` added to the image and `ext-bcmath` to `composer.json`; verified with a real POST against MySQL in Docker |
| R2-02 | high | Browser Back after the onboarding receipt wrote the submitted application (personal data) back to sessionStorage; a refresh allowed a duplicate | Wizard frozen after the receipt; nothing persisted; state cleared in memory too |
| R2-01 | medium | Typing "12,50" in a discount field emptied it (the controlled input re-rendered "12,5" as "12,50" mid-typing) | `PercentInput` keeps the typed text while focused, normalises on blur |
| R2-03 | medium | A line whose product left the catalogue was silently dropped from the saved quote | Listed as a problem that blocks saving |
| R2-04 | medium | "Show more quotes" could repeat a row when a quote was created between pages | Rows de-duplicated by id on append; load-more errors have their own message |
| R2-05 | medium | A 200 that was not JSON (proxy/captive portal page) resolved as `null` | Typed `server` error; 403 gets its own `forbidden` message |
| R2-06 | low | `loginUrl` "/\t/evil.example" passed (browsers strip tabs) | Whitespace and control characters refused |
| R2-07 | medium | Two overlapping island mounts left a blank island | `mounting` state set before the first await |
| R2-UI-01 | medium | `UiMoneyInput`: a value set by the parent while focused was overwritten on blur | Commit on blur only if the user typed since focus |
| R2-UI-02 | medium | `UiMoneyInput`: after invalid input the model kept the old amount | Contract changed: invalid input emits `null` + `error`; the typed text stays visible |
| R2-P2 | medium | Phone/ICE pasted with no-break spaces passed the client, failed the server | Server strips `\p{Z}` with `/u`; fixture cases added on both sides |
| R2-P3 | medium | Email taken in another letter case by a legacy row passed `unique` | Case-insensitive uniqueness check |
| R2-P4 | low | Catalogue listed products whose price the domain refuses | Price range filtered too |
| R2-P5 | low | `company`/`phone` returned `null` against the OpenAPI `string` type after a legacy save | Resources return `''` per the contract |

Also fixed from round-2 leads: company name and city now counted in characters too (rest of R1-15), quote email no longer loads web fonts from Google (privacy) nor prints a "-0,00 MAD" discount, `UiModal` syncs `open` when the browser closes the dialog itself.

Left as documented, not fixed: browser Forward after editing an earlier wizard step without pressing Continue shows the previous draft on the review screen (visible to the user before submitting); legacy `POST /legacy/ajax/products` is unauthenticated (a planted legacy issue, retired with the legacy page).

## Round 3

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R3-04 | high | `docker compose up` a second time re-seeded and hit a unique violation: the migrate job failed and the app never started | Seeder runs once (skips when data exists); `migrate --seed` is safe on every start |
| R3-01 | medium | Showcase "hardening" section rendered an empty list | Rounds are parsed from this log at build time |
| R3-02 | medium | `UiTabs` used raw tab ids in `id`/`aria-controls` ("Nice to have" = 3 IDREFs); axe flagged the showcase | DOM ids from the tab position |
| R3-03 | medium | After a server 422 the page said "check the highlighted fields" but highlighted nothing | Server field errors mapped onto customer and line fields; other messages listed in the alert |
| R3-09 | medium | Removing a quote line with the keyboard dropped focus to `<body>` (WCAG 2.4.3) | Focus moves to the next line, the previous one, or "Add line" |
| R3-05 | low | A staff user could open the portal and got 404/403 inconsistently | `can:customer` gate on the portal API and page (403), documented in OpenAPI |
| R3-06 | low | `UiMoneyInput`: after an invalid entry a parent reset to `null` could not clear it (null → null is invisible to a watcher) | Exposed `reset()`, documented in CONTRIBUTING |
| R3-07 | low | CONTRIBUTING documented `1 234,50 MAD`; every formatter prints `1.234,50 MAD` | Doc fixed |
| R3-08 | low | Docker assets stage did not copy the Blade views, so Tailwind classes used only there were missing from the image CSS | Views copied into the assets stage |
| R3-10 | low | The showcase said "CI blocks a merge without tests" with no coverage floor | Coverage floors in app and UI library, enforced in CI; wording changed to what CI does |

Also fixed from round-3 leads: the metrics script now counts real axe scans, exits non-zero when any suite fails, and builds the islands before E2E (it had measured a stale bundle once); the showcase computes "all green" from the measured results instead of stating it; quote save success is announced once, not twice; the issue catalogue's category total corrected to 57.

Left as documented: toasts would be announced twice if two islands shared one page (no page does today); deleting a customer that has quotes is blocked by the foreign key (no deletion endpoint exists yet).

## Round 4

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R4-06 | medium (security) | Docker runs in production mode and seeded the documented demo logins: a stack on a reachable host would have a public staff login | Demo logins only outside production, or with an explicit `DEMO_LOGINS=true` for a private demo; seeding is one transaction |
| R4-01 | medium | Demo SPA: the skip link (`#main`) was read as a route and sent keyboard users to "New quote", losing their page | Only `#/…` hashes route |
| R4-02 | medium | Server 422 errors stayed after edits and, keyed by position, jumped to the wrong line after a removal | Server errors cleared on any edit (they describe the request that was sent) |
| R4-04 | medium | LAMP/WAMP steps lacked `bcmath`, so `composer install` failed as written | `bcmath` added to the steps and requirements; `chown` after `sudo git clone` |
| R4-03 | low | Demo gateway skipped reference numbers | Next id from the highest existing id; demo also returns 409 on key reuse and sorts with the API's id tie-break |
| R4-05 | low | Showcase build reused an old Storybook, so a redeploy could ship stale component fixes | Storybook rebuilt on every showcase build |
| R4-07 | low | `UiMoneyInput`: after Enter, a value set by the parent was hidden and overwritten on blur | Commit clears the dirty state |

Also: the round-3 guard no longer hard-codes the number of rounds; `.env` feature-flag values are documented as defaults (Pennant stores the live value); demo quote dates are relative to today; onboarding error ids are unique per island.

## Round 5

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R5-01 | medium | Onboarding: a server 422 sent the user back to the Contact step, then VeeValidate re-validated the step and wiped the server's message, so Continue → Submit looped without a reason | Flow errors kept until that field is edited; the "Not sent" alert shows on every step |
| R5-02 | low | Zod accepted `karim@exa-.com`; the server's `email:rfc` refused it at the very end | Client refuses domain labels starting or ending with `-`; case added to the shared fixture |
| R5-03 | low | Live demo: the customer portal showed other customers' quotes, and a quote saved in the demo never appeared there | Demo portal reads the builder's live list, filtered by customer (one `createDemoGateways()` used by the demo and its tests) |
| R5-04 | low | Seeded quotes all had the seeding time as `updated_at`, so the portal activity dates were wrong | Totals update without touching timestamps |
| R5-05 | low | ICE/phone with an interior U+FEFF passed the client, failed the server | Server also strips U+FEFF; fixture case added |
| R5-06 | low | A search over 100 characters showed a generic "check the highlighted fields" error on the quote list | `maxlength=100` and the request capped at 100 characters |
| R5-07 | low | Published metrics were older than the round 3 and 4 fixes | Re-measured; `scripts/check-metrics-fresh.mjs` in CI fails when metrics are older than the last code/test change or record failures |

Also from round-5 leads: feature-flag env values parsed as real booleans (`off` no longer means on), the performance budget is labelled as targets (not yet enforced by CI) with onboarding's 3-point Lighthouse gap named as the open item, LAMP steps say to set `APP_ENV=production` and `APP_DEBUG=false` on a reachable server, and OpenAPI documents the rate limit on every route.

## Round 6

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R6-01 | medium | Live demo: opening the customer portal a second time showed a blank profile form | Form filled immediately from the store; demo gateway returns fresh objects like HTTP |
| R6-02 | low | Zod accepted a 64-character domain label that the server's `email:rfc` refuses | Label length 1-63 checked too; fixture case added |
| R6-03 | low | Demo quotes created in 2027 would be numbered `Q-2026-…` | Year from the creation date, like `Quote::nextReference` |
| R6-04 | low | The stale-metrics guard ignored inputs the metrics depend on (fixtures, Blade views, routes, seeders…) | Guard watches every measured path |
| R6-05 | low | Docs said lint stops domain code using `fetch`; it only blocked imports | `no-restricted-globals` (fetch, storage, DOM) and `Date.now` banned in domain code |
| R6-06 | low | CONTRIBUTING still defined staff as "no customer" (pre R2-P1) | Contract updated: `is_staff`, `can:customer`, cascade |
| R6-07 | low | The log claimed OpenAPI documents the rate limit on every route; only one listed 429 | `429` referenced on every operation |
| R6-08 | low | Sorting quotes by reference was string order past 9999 | Length first, then value (API and demo) |

Also: the showcase build finds pnpm when started through `npx pnpm@…` (pnpm 12 is a native binary), which is how the Cloudflare Git build runs it; `.env.docker.example` ties `APP_URL`/`SANCTUM_STATEFUL_DOMAINS` to `WEB_PORT`.

## Round 7

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R7-01 | medium | The README said to open `showcase/dist/index.html`; from disk Chrome blocked the module script: blank page | The page ships as one classic deferred script (no code splitting needed), so it works from `file://`; the README also shows how to serve the full site |
| R7-02 | medium | `_headers` set `X-Frame-Options: DENY` everywhere: the deployed Storybook could not render its own same-origin iframe | `/storybook/*` detaches DENY and sets `SAMEORIGIN`; the test simulates Cloudflare's join/detach rules and fails without the fix |
| R7-03 | low | From January 2027 the demo's seeded quotes would carry `Q-2026-` references | Demo references numbered per year from each date; new demo quotes follow the same per-year sequence |
| R7-04 | low | Reference sort (R6-08 fix) put `Q-2026-10000` above 2027 quotes | Year, then number length, then value (API and demo) |
| R7-05 | low | The metrics guard still missed configs that change what is measured | Vitest, Vite, Playwright, bootstrap, phpunit, package and lock files added |
| R7-06 | low | Domain lint missed `new Date()`, `globalThis.fetch` and dynamic `import()` | Banned in domain code |
| R7-07 | low | After "Start over" the customer field still showed the previous customer | `UiCombobox` clears its text when the parent clears the value |
| R7-08 | low | "Sign in again" from the Vue portal landed customers on the retired jQuery portal | The link goes to `/portal`, which sends guests to sign in and back |

Also from round-7 leads: the wizard keeps other query parameters when it records the step, the README says the email is rendered by the Mailable (nothing sends it in the demo), and `security.md` says CSP violations show in the console because the demo configures no report endpoint.

## Round 8

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R8-01 | high | On MySQL (Docker, LAMP, WAMP) every API search returned 500: `ESCAPE '\\'` is an unterminated string in MySQL's default mode. Customers could not be picked, so no quote could be saved | `!` as the LIKE escape character (plain in both engines); confirmed on a real MySQL 8.4 and through the Docker stack |
| R8-02 | high | On MySQL every onboarding submission returned 500: the temporary reference (40 characters) overflowed its 20-character column. SQLite ignores lengths | 20-character temporary value; confirmed on MySQL and Docker |
| R8-03 | low | After a server 422 and an unrelated edit, the alert still said "check the highlighted fields" with nothing highlighted | The alert is cleared with the stale field errors |
| R8-04 | low | The metrics guard did not watch `composer.json`/`composer.lock` | Added |

How it slipped through: CI and every PHP test ran on SQLite, while the documented stacks run MySQL; the last MySQL check predated round 1. Now a **`backend-mysql` CI job** runs the whole PHP suite on MySQL 8.4 (locally: 107 passed, 2 SQLite-only simulation tests skipped). Two tests also assumed MySQL resets auto-increment ids on rollback; they now use real ids.

## Round 9 (with a real MySQL 8.4 server)

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R9-01 | medium | Two staff saving at the same moment: the loser hit the unique reference and got a 500. The retry never ran, because the code inspected the exception message, which always lists every column, including `idempotency_key` | Decide by the data: a row with our key means a same-key replay, otherwise take the next reference (the same pattern removed from onboarding) |
| R9-02 | low | A 422 arriving after the user removed a line put the server's positional error on the wrong line | If the form changed during the request, no positional errors; the user is asked to check and save again |

Also verified on MySQL this round (held): LIKE escaping with `\`, `!`, `%` and quotes; huge page numbers; seeding twice in production; every column length vs its validation limit; integer ranges; same-key races; boolean casts; the `backend-mysql` CI job really runs on MySQL.

## Round 10

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R10-01 | medium | A quote saved without an edit made during the request showed a red "The quote was not saved" alert whose text said it was saved | Separate state and a warning: "Saved without your last change" |
| R10-04 | medium | The documented hot-reload dev setup was blocked by the CSP: Vite published itself as `[::1]`, which a CSP source list cannot express | Vite pinned to `localhost`; the middleware reads the hot file and maps loopback IPs to `localhost` |
| R10-02 | low | Domain lint banned only the aliases of the HTTP client and the event bridge; relative imports passed | Relative paths banned too |
| R10-03 | low | Every onboarding submit failure said "fix the highlighted field", also for timeouts with nothing highlighted | Said only when a field is highlighted |
| R10-05 | low | Paged GET routes returned 422 for bad queries, undocumented in OpenAPI | 422 documented; types regenerated |
| R10-06 | low | `architecture.md` said Pinia state is shared across islands; each island has its own Pinia | Doc corrected |

Also from round-10 leads: customers who sign in land on `/portal` (the cutover URL), not the retired jQuery portal; the new pages have a sign-out button; the MySQL CI job requests `bcmath` correctly (YAML flow-map quoting); the last placeholder `L-0xx` comments carry their real IDs.

## Round 11

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R11-01 | high | On the documented LAMP/WAMP host (`http://demo.test`, not a secure context) `crypto.randomUUID` does not exist: the quote builder rendered blank and onboarding submit silently did nothing | RFC 4122 v4 fallback built on `crypto.getRandomValues` (available everywhere); onboarding creates its key inside the try, so any failure is shown |
| R11-02 | low | "Start over" kept the "Saved without your last change" warning on an empty form | Cleared on reset |
| R11-03 | low | Domain lint did not ban imports of the island mounting code or the demo wiring | Banned (alias and relative) |

Also: the E2E server trusts the documented LAMP host (the tests open `demo.test` through a host-resolver rule), the LAMP steps say when to add a host to `SANCTUM_STATEFUL_DOMAINS`, CONTRIBUTING names the lint rules actually used.

## Round 12 (documented environments the tests did not run in)

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R12-02 | high | `docker compose up --build` from a working copy that had ever run Laravel shipped its cached package manifest (dev-only providers) into the image: the migrate job crashed and the app never started | `.dockerignore` excludes `bootstrap/cache/*.php` and the image deletes any cached manifest; verified by building from this dev checkout (migrate exit 0, onboarding 201) |
| R12-01 | medium | An island whose component threw during setup was reported "mounted" after its legacy fallback link was already removed: a blank area (how R11-01 surfaced) | Setup errors are recorded during mount; the app is unmounted and the fallback restored |

Also from round-12 leads: `php artisan users:create <email> --staff|--customer=<id>` creates logins on a host without demo accounts (tested); `DEMO_LOGINS` is read through config, so `php artisan optimize` keeps it; the onboarding URL keeps its `#fragment`.

Held this round: production mode with `php artisan optimize` (config, routes, views), Windows CRLF checkouts, Vite's default browser targets, the static showcase from file:// and both hosts, MySQL collations.

## Round 13

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R13-01 | high | The docs said PHP 8.3+ and the LAMP step installed PHP 8.3, but the locked Symfony 8 packages need PHP 8.4.1: the documented LAMP/WAMP install could not run `composer install` | PHP 8.4 everywhere: docs, LAMP (ondrej PPA on Ubuntu 24.04), WAMP addon, `composer.json` `^8.4.1` (Docker and CI already ran 8.4) |
| R13-02 | low | After a reload mid-wizard, "Start a new application" refilled the form with the application just sent | Form reset forced, not merged into the restored initial values |
| R13-03 | low | Two islands on one page would share element ids (each Vue app restarts `useId()` at `v-0`) | A unique id prefix per island |
| R13-04 | low | On MySQL `users:create --customer=1abc` passed the exists check (cast to 1) and crashed | Numeric id required before anything else |

Also: the Node requirement is stated as 22.22+ (what the installed toolchain needs), an island whose providers fail keeps its fallback, and the standalone `?api=http` mode is documented as API debugging only.

## Round 14

Six reviewers in parallel, one area each (documented setups, security, money and data, UX and accessibility incl. French/Arabic, claims against the code, the newest extras), so one round covers everything at once. 52 reports; 3 were the same defect seen from two areas and one was a framing choice, not a defect, which leaves 48. Tests: `round-14-*.test.ts`, `Round14*Test.php`, `e2e/hardening-round-14-ux.spec.ts`, `app/tests/issue-map-proofs.test.ts`.

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R14-setup-01 | high | The showcase build failed: static `src`/`poster` paths in templates were turned into imports of files that live in `public/` (Cloudflare, Vercel and CI all build it) | Bound URLs, like the other images |
| R14-setup-02 | high | Every documented `pnpm install` exited 1 (pnpm 12 refuses unapproved build scripts) | `allowBuilds` in `pnpm-workspace.yaml`: esbuild yes, telemetry no |
| R14-sec-01 | high | Legacy quote list and its AJAX served every quote with customer names to guests and customers (L-059) | Legacy routes behind the same `staff`/`customer` gates as the new pages |
| R14-sec-02 | high | Legacy onboarding confirmation readable by guessable id; "who applied" lookups open (L-060, L-058) | Confirmation only for the session that submitted; lookups rate limited; the new flow has none |
| R14-sec-03 | high | A guest could write a quote with any total through the legacy AJAX | Same staff gate |
| R14-claims-01 | high | The performance doc said the quote builder was lighter than legacy; measured, it is heavier | Corrected; all four migrated pages are heavier, said plainly |
| R14-claims-05 | high | 11 issue-map rows marked "Fixed" cited source files, not tests | `issue-map-proofs.test.ts`, one test per issue; existing PHP tests cited |
| R14-claims-08 | high | A showcase line repeated a detail about a former colleague's role | Removed |
| R14-extras-01 | high | The documented mock API did not serve the paths the app calls and needed an undocumented cookie | Mock removed (with R14-extras-02/03/04 and its two dev advisories); the workflow builds on the typed in-memory gateways |
| R14-setup-03 | medium | Turning `DEMO_LOGINS` on after a first start never added the logins | Logins seeded in their own idempotent step |
| R14-setup-04 | medium | The key-generation command in `.env.docker.example` failed and seeded without logins | `openssl rand` one-liner, no container |
| R14-setup-05 | medium | An unauthenticated API call without `Accept: application/json` gave a 500 | Guests redirected to the login, API calls get a JSON 401 |
| R14-data-01 | medium | Five staff saving at once: the reference retry gave up after 3 tries (500) | Up to 10 tries with jitter |
| R14-claims-02/03/04 | medium | Hand-typed numbers stale (Lighthouse gap, E2E count); security doc said dependency scanning was missing | Corrected or linked to the measurements |
| R14-claims-06 | medium | L-022's proof cited axe rules that axe 4.14 no longer runs | Unique-id check added to every e2e accessibility scan |
| R14-extras-05 | medium | `?lang=` in the link beat the language picked in the wizard on reload | Picking a language removes `lang` from the URL |
| R14-ux-01 | medium | "(required)" read out in English in the French and Arabic forms | `requiredText` prop, translated by the wizard |
| R14-ux-03 | medium | Continue with errors: focus stayed on the button, nothing announced | Focus moves to the first field in error |
| R14-ux-04 | medium | Portal "Show more" vanished with focus on it (last page) | Focus moves to the first new row; count announced |
| R14-ux-06 | medium | Showcase skip link hidden under the sticky header | Raised above it |
| R14-ux-08 | medium | `UiTabs` overflowed at 320 px (reflow) | Tab list scrolls |
| R14-sec-04 | low | Staff opening the legacy portal got a 500 | `customer` gate gives 403 |
| R14-sec-05 | low | A huge `page` number gave a 500 on PHP 8.5+ | `max:100000`, in the contract too |
| R14-data-02 | low | Email taken between validation and save gave a 500 | Unique violation turned into the documented 422 |
| R14-data-03 | low | An email with a 63-character second domain label passed the client, failed the server | Client mirrors the server's label limits |
| R14-data-04 | low | Names padded with invisible characters counted differently on client and server | Client trims the same set as Laravel |
| R14-data-05 | low | Reference year and displayed date used different clocks at new year | One business timezone (Africa/Casablanca) for both |
| R14-extras-06 | low | Translation lookup crashed on inherited names (`constructor`) | Own keys only |
| R14-extras-07 | low | Server validation messages stayed English in the French and Arabic forms | Server uses the shared, translated texts |
| R14-extras-09 | low | Dependabot did not watch the compose images | `docker-compose` ecosystem added (its update PRs were later switched off: the repo exists for one application) |
| R14-extras-10 | low | Re-recording left a stale poster and, on failure, a running server | Poster generated; cleanup on exit |
| R14-extras-11/12, R14-claims-07 | low | A decision record and the coaching doc described code that works differently | Reworded to match the code |
| R14-claims-10/11/12/13/14, R14-setup-06 | low | Small overstatements (every number generated, Pinia everywhere, combobox for products, "Live demo" link to a README, all 100 defects by reviewers, build size) | Reworded |
| R14-ux-05/07/09 | low | Focus lost when dismissing a toast; section headings under the sticky header; demo route change kept focus and title | Focus returned; scroll padding; title and focus per route |

## Round 15

The same six areas, first checking that the round-14 fixes held, then each area again. Most finds were gaps the round-14 fixes left or caused. Tests: `round-15-*.test.ts`, `Round15*Test.php`, `e2e/hardening-round-15-ux.spec.ts`, `round-14-followup.test.ts`.

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R15-claims-01 | high | The CI freshness check compared clock times, so metrics committed with the code always looked stale and CI went red | `metrics.mjs` records a fingerprint of every measured file; the check recomputes it from the commit |
| R15-sec-01 | medium | A customer could put markup in their own name (new profile API) that the staff legacy quote list injected with `.html()` | Customer fields escaped in the staff legacy JSON (containment; the legacy page itself is unchanged) |
| R15-claims-02 | medium | README, docs index and ADR 0006 still promised the removed mock server | Reworded to the typed in-memory fakes |
| R15-claims-03 | medium | 14 round-14 fixes had no test naming them | `round-14-followup.test.ts`, plus a PHP test for the JSON 401 |
| R15-claims-04 | medium | L-001's cited test never checked per-island Pinia or `window` | Issue-map proof: two islands, two Pinia instances, no new `window` keys |
| R15-ux-01 | medium | The round-14 tab overflow fix clipped the keyboard focus ring | Tab list wraps instead of scrolling |
| R15-ux-02 | medium | Plan step: Continue with no plan left focus on the button | Radios carry `aria-invalid`, focus moves to the first |
| R15-ux-03 | medium | Portal profile: a client-side error left focus on Save, nothing announced | Focus moves to the first field in error |
| R15-ux-06 | medium | Every onboarding step opened with its fields already marked "Required" | The form's validation state resets on each new step |
| R15-tool-01 | medium | A crashed test suite (E2E server down, a file failing on import) was recorded as "0 failed" | Failed suites, E2E errors and an empty run all count as failures; the old report is deleted first |
| R15-sec-02 | low | The legacy lookups shared the new onboarding API's rate limit | Their own limiter |
| R15-sec-03 | low | The login page printed the demo password in production | Shown only where the demo accounts exist |
| R15-sec-04 | low | `password[]=x` on the login gave a 500 | Non-string input is a failed login |
| R15-sec-05 | low | Turning `DEMO_LOGINS` off again kept the published-password accounts | Removed in production when the flag is off |
| R15-sec-06 | low | A git-ignored `legacy/.env.production` would be copied into the image | Ignored and removed in the Dockerfile |
| R15-data-01 | low | The demo portal login could attach to a real customer with the lowest id | Attached only to the seeded demo customer |
| R15-data-02 | low | 15+ large quotes saved at the same moment could still exhaust the retries (500) | Per-year counter row locked in the save transaction (measured once by hand on MySQL 8.4: 30 saves of 200 lines at once, all saved, numbers gapless) |
| R15-data-03 | low | The business-timezone comment gave a new-year example the current tz data no longer supports | Reworded |
| R15-setup-01 | low | Sign-in compared emails with case on SQLite, `users:create` stores them lower case | Login lower-cases too |
| R15-setup-02 | low | The compose error said `.env` where the docs use `.env.docker` | Message names `.env.docker` and `--env-file` |
| R15-ux-04 | low | Back after picking a language, then reload, restored the old language | Step URLs drop `?lang=`; the language is remembered |
| R15-ux-05 | low | The home page scrolled sideways at 320 px | Table scrolls in its own box |
| R15-ux-07 | low | The ICE number sat on the wrong side on the Arabic review step | Isolated with `bdi`, aligned like the other values |
| R15-claims-05/06/07/08/09/10/11/12/13 | low | Stale details: retry count, a line reference, the plan cited for L-039, "most pages heavier", axe on stories, a reproduce step without login, the `status` filter missing from CONTRIBUTING, "never in place", Pinia per context | Corrected |
| R15-tool-02/03/04/05 | low | Screenshot script left a server behind on failure; a failed ffmpeg kept the old MP4; same-commit stale metrics went unnoticed; leftover config comments | Exit cleanup; old MP4 and poster removed; fingerprint check; config cleaned |

A wording pass ran alongside this round (a reviewer given only the role's needs, checking every claim against the code and the CV); it changed wording, not facts.

## Round 16

Four reviewers checked only what round 15 and the wording pass changed. 19 reports; R16-ux-01 and R16-claims-08 are the same defect, and round 17 showed R16-data-04 could never happen, which leaves 17. No product-code defect above low: the two medium finds were wording from the wording pass. Tests: `round-16-*.test.ts`, `Round16*Test.php`, `e2e/hardening-round-16-ux.spec.ts`.

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R16-claims-01 | medium | The README said 26 places could inject a user's text as HTML; some of those spots only ever get constant text | Says what is counted: places the code writes raw HTML into the page |
| R16-claims-02 | medium | `legacy/ISSUES.md` named round 14 as the only in-place change to the legacy code; round 15 changed it too | Names the security containment from rounds 14 and 15 |
| R16-data-04 | not counted | Reported as: the metrics script could reuse last run's unit and PHP reports. Round 17 found the script has always cleared that folder at start-up, so it could not happen | Kept as harmless belt and braces; not in the totals (R17-data-06) |
| R16-claims-03/04/05/06/07 | low | "Can't disagree on a price" went beyond 18 shared cases; the 30-save race was presented as reproducible; the reviewers were not called AI agents; "any page" when two pages share one switch; three AI-sounding phrases | Reworded to what is proven |
| R16-ux-01, R16-claims-08 | low | "Watch a rollback" landed on the screenshots, not the video | Links to the video heading |
| R16-ux-02 | low | Wrapped tabs: the first row's underline floated above the line | Each tab draws its own line |
| R16-ux-03 | low | Opening `?lang=ar` dropped the language from the address, so a copied link opened in English | Step URLs keep the language on screen; a picked language still wins on reload |
| R16-sec-01 | low | `email[]=x` on the login broke the page it returns to | Only the cleaned email goes back to the form |
| R16-sec-02 | low | The home page printed the demo logins in production | Shown only where the accounts exist |
| R16-data-01 | low | A save crossing midnight on 31 December could create the new year's counter inside the transaction (deadlock) | The year is fixed once per attempt, its row created before the transaction; deadlocks retried |
| R16-data-02 | low | The freshness fingerprint dropped non-ASCII paths (git's quoted output) | Raw paths (`-z`) on both sides |
| R16-data-03 | low | One failing test counted as three (every enclosing describe) | Only files that crashed without a failing test are added |
| R16-data-05 | low | The issue map still described L-025's fix as `MAX()+1` with retry | Describes the locked counter |
| R16-data-06 | low | A CI comment said the check reads commit dates | Corrected; shallow checkout is enough |

## Round 17

Two reviewers checked only what round 16 changed. No high or medium: the rounds stop here. The one medium-rated report (R17-claims-01: seven round-16 wording fixes had no test, so "each one is now a test" was not yet true) is fixed and now guarded for good: a test fails CI whenever a logged defect has no test naming it. Tests: `round-17-*.test.ts`, `Round17DataTest.php`, `round-16-followup.test.ts`.

| ID | Sev | What broke | Fix |
|---|---|---|---|
| R17-claims-01 | low | Seven round-16 fixes had no test naming them | `round-16-followup.test.ts`; the coverage check stays in CI |
| R17-claims-02 | low | `legacy/ISSUES.md` listed rounds 14 and 15 as the only in-place legacy changes; round 16 made one too | No round numbers: "the security containment from the hardening rounds" |
| R17-claims-03 | low | The README hardening block, the log intro and the docs index still said "reviewers", not AI agents | AI reviewer agents everywhere |
| R17-claims-04 | low | The round-16 intro contradicted its own medium count | Rewritten |
| R17-claims-05 | low | The demo-login hint said "local only" where it can show on a private production demo | "demo only, never on a public host" |
| R17-claims-06 | low | The README money line typed "18 cases" instead of reading the fixture, and called them all totals | Counts read from the fixture: 9 totals, 9 must-reject cases |
| R17-data-01 | low | On SQLite a lock conflict in the save transaction ("database is locked") was not retried | Retry on any concurrency error Laravel recognises, not only MySQL's 40001 |
| R17-data-02 | low | A committed symlink would never match in the freshness fingerprint | Links hashed as their link text, as git stores them |
| R17-data-03 | low | File names with a newline or a tab broke the fingerprint | One path per hash call; split at the first tab only |
| R17-data-04 | low | A Vitest run that exited non-zero with a clean JSON report was published as passing | A non-zero exit counts as a failure |
| R17-data-05 | low | metrics.json counted every describe() as a test file | Counts files |
| R17-data-06 | low | The log counted R16-data-04, which could not happen | Marked not counted; round 16 total corrected to 17 |

