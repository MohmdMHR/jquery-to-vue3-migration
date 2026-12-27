# Bottlenecks: what will slow this down, how it is avoided now, how it stays future-proof

**In short:** where this design will feel strain as usage and the team grow, what already protects against it, and the next step to take when the numbers ask for it.

Honest list. **Now** says what the repo already does, or "not yet" when it is only a plan. **Future-proof** is the next step when the numbers say it is needed: measure first, then change.

## 1. Front-end performance

| Bottleneck | Why it bites | Now | Future-proof |
|---|---|---|---|
| Shared runtime (Vue, Pinia, Zod) on the first page | A visitor pays it once before any island works; most migrated pages ship more bytes than their jQuery version ([metrics](../metrics/README.md)) | One lazy chunk per system; hashed assets cached for a year (nginx, `_headers`, `vercel.json`) | Size check in CI (fails over budget, see [performance budget](performance-budget.md)); `modulepreload` for the shared chunk; lighter validation where a full Zod schema is not needed |
| Onboarding chunk is the largest (VeeValidate) | Onboarding Lighthouse performance is 4 points under legacy | Not yet fixed, named as the open item | Load the form library only on the steps that need it, or validate with the domain schemas alone |
| One Vue app per island | Several islands on one page each mount their own app and Pinia | Today each migrated page has one island | When every widget on a page is Vue, mount one app for the page; until then keep islands per page few |
| Two stacks on one site | jQuery and Vue assets both load while a page is mid-migration | Migrated pages load no jQuery at all | Delete legacy pages and assets two quiet weeks after cutover; jQuery leaves the layout with the last flag |

## 2. API and database

| Bottleneck | Why it bites | Now | Future-proof |
|---|---|---|---|
| Quote references from `MAX()+1` | Concurrent saves compete for the same number | A per-year counter row locked inside the save transaction, so concurrent saves queue for the next number (measured once by hand on MySQL 8.4: 30 saves of 200 lines at once, all saved, no gaps); the unique index and a short retry still cover numbers written by the legacy page | A database sequence if saves ever need to run without that short lock |
| Offset pagination with `COUNT(*)` | Deep pages and total counts get slower as quotes grow | Indexed `created_at`, id tie-break, 20 per page; flat query count (no N+1, tested) | Keyset (cursor) pagination for long lists; `simplePaginate` where the total is not shown |
| `LIKE '%term%'` search | A leading wildcard cannot use an index | Escaped, capped at 100 characters, paged | MySQL FULLTEXT or a search engine (Laravel Scout + Meilisearch) when the tables are large |
| Idempotency keys stored on rows forever | Unique indexes grow with every quote and application | Fine at this size | Separate idempotency table with an expiry (e.g. 24 h) and a scheduled cleanup |
| Flags read from the database | One lookup per flag per request | Pennant caches values within a request | Pennant on the cache store (Redis); remove a flag once its page has fully cut over |

## 3. Scaling the servers

| Bottleneck | Why it bites | Now | Future-proof |
|---|---|---|---|
| Sessions and cache in the database | Every request touches MySQL for state | Works across several app containers (no local files) | Redis for sessions, cache and rate limits |
| Mail and slow work run in the request | A slow mail server would slow the user's save | Nothing sends mail yet in the demo; `QUEUE_CONNECTION=sync` in Docker | Queue workers (database or Redis) for mail and exports; Mailables are already classes ready to queue |
| Single PHP container | No horizontal scaling story in compose | Stateless app container, read-only filesystem | More app replicas behind nginx or a load balancer; static assets on a CDN |
| Rate limits by IP for anonymous onboarding | Offices behind one IP, or a proxy/CDN in front, share one limit | Logged-in users are limited per user; onboarding 10/min per IP | Configure trusted proxies so the real client IP is used; per-email or per-ICE limits for onboarding |

## 4. Contracts and data model

| Bottleneck | Why it bites | Now | Future-proof |
|---|---|---|---|
| Hand-written OpenAPI | The YAML can drift from what Laravel actually returns | CI checks YAML vs generated TypeScript types; shared fixtures check money and validation on both sides | Response-schema tests in PHPUnit against the OpenAPI file, or generate the spec from the code |
| SQLite in development, MySQL in production | Engine differences hid two production 500s (hardening R8) | A CI job runs the whole PHP suite on MySQL 8.4 | Keep it; add MariaDB if a WAMP install uses it |
| Customer email lives in two tables | Changing it in the portal does not change the login email | Documented trade-off | One identity table, or keep them in sync in the same transaction |

## 5. Team and process

| Bottleneck | Why it bites | Now | Future-proof |
|---|---|---|---|
| The lead as the only reviewer | Two mid-level developers wait on one person | One-working-day review rule, review checklist, small PRs | Cross-review between the two developers after their first cutover; CODEOWNERS per bounded context |
| Knowledge in one head | Holidays and turnover stop the migration | Playbook, decision records, CONTRIBUTING, Storybook docs | Each developer owns a context end to end and writes its part of the docs |
| Component library as a gate | Every new component waits for the lead's API approval | Small API rules, a story and an axe test per component | Contribution guide in Storybook; approve the API in the issue, not in the PR |
| Rules held in memory | Standards drift under deadline pressure | Lint enforces layer boundaries and domain purity; CI enforces tests and coverage floors | Add each new recurring review comment as a lint rule or a test |

## 6. Testing and delivery

| Bottleneck | Why it bites | Now | Future-proof |
|---|---|---|---|
| E2E time grows with every page | Slow feedback, then people skip it | Under a minute on one worker ([count and time measured](../metrics/README.md)) | Playwright sharding in CI; keep E2E for journeys and push rules down to unit tests |
| Stale numbers in the showcase | A demo that claims old results misleads | `check-metrics-fresh.mjs` fails CI unless the metrics were measured on exactly the committed code and tests (a fingerprint of every measured file), or when they record failures | Publish metrics from CI artifacts instead of committing them |
| Flaky timing tests | Debounce and network tests can race | Fake timers and explicit waits; Playwright retries once in CI only | Track flaky tests and fix them first rather than adding retries |
