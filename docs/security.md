# Security

**In short:** what could go wrong (injected scripts, fake prices, duplicate orders, one customer seeing another's data…), how the old code was exposed, and how the new code prevents each case, with the test that proves it.

| Threat | Legacy (ID) | Migrated | Proof |
|---|---|---|---|
| XSS from DB or user text | `.html()`, string-built HTML (L-012, L-036, L-047) | Vue text interpolation only; `vue/no-v-html` lint error; island props via an escaped attribute + Zod | `e2e` dialog guard, `QuoteMailTest`, `mount.test.ts` |
| Script injection via inline JSON | `{!! json_encode !!}` (L-019, L-051) | No inline scripts on migrated pages; enforced nonce CSP | `CutoverTest` |
| Trusting client totals | stored as sent (L-014) | Server recomputes from the catalogue | `QuoteApiTest` |
| Mass assignment | `$request->all()` (L-015) | Form Requests, `validated()`, whitelisted line keys | `QuoteApiTest` |
| SQL wildcard / injection in search | — | Eloquent bindings; `%`/`_` escaped in LIKE | `test_customer_search_treats_wildcards_literally` |
| Duplicate records | double click (L-013, L-049) | Idempotency-Key (UUID), body hash, 409 on reuse with a different body | `QuoteApiTest`, `PortalAndOnboardingApiTest` |
| Access to another customer's data | — | Portal: user → customer from the session, never from the URL. Quoting API: staff only (`can:staff`), customer search returns no contact details (hardening R1-09, R1-10) | `test_a_user_only_sees_and_edits_their_own_customer`, `StaffApiAuthTest` |
| Legacy routes left open | no access control, confirmation by guessable id, "who applied" lookups (L-058, L-059, L-060, found in hardening round 14) | Legacy code kept as the "before", but its routes sit behind the same `staff` / `customer` gates as the new pages, so a rollback keeps them; the confirmation answers only the session that submitted; lookups rate limited (the new flow has none) | `Round14SecurityTest`, `LegacyPagesTest` |
| Auth | copy-pasted checks (L-027) | `auth:sanctum` middleware, SPA cookie auth with CSRF | `test_portal_requires_authentication` |
| Brute force / spam | no throttle (L-039) | `throttle:api` 120/min, `throttle:onboarding` 10/min; login still legacy (open) | `test_onboarding_is_rate_limited` |
| Vulnerable libraries | jQuery 1.12.4 CVEs (L-054) | Migrated pages load no jQuery; CI `audit` job fails on any high advisory in production dependencies (PHP and JS), CodeQL on every push; GitHub security alerts on the repository | `CutoverTest`, CI `audit` job |
| Clickjacking, sniffing | none | `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy` | `CutoverTest` |

## Content Security Policy

`legacy/app/Http/Middleware/SecurityHeaders.php`

- Migrated pages: enforced `Content-Security-Policy` with a per-request nonce for Vite scripts (`script-src 'self' 'nonce-…'`).
- Legacy pages: the same policy as `Content-Security-Policy-Report-Only`. Every violation the browser reports (in the console; the demo configures no `report-to` endpoint, a real deployment would) is an inline handler or inline script still to migrate: that list is the migration backlog.
- `style-src 'unsafe-inline'` remains for the inline `<style>`/`style=""` attributes the Tailwind/Vite output and Storybook use in development; no user content reaches styles. Tightening it with nonces is listed as a next step.

## Container

`docker-compose.yml`: app container runs as `www-data`, read-only root filesystem with tmpfs for Laravel caches, `no-new-privileges`, all capabilities dropped. MySQL uses a random root password and a non-root app user. No secrets in git: `.env.docker` is ignored, `.env.docker.example` has empty values.

## Not covered (demo scope)

HTTPS termination, secrets manager, WAF, migrated login page (L-039). Dev-only advisories: the Maizzle email build pulls an older HTML parser with known advisories; it only ever reads our own template at build time and never ships, and forcing the patched parser breaks CSS inlining, so it waits for an upstream release (checked by hand before a release).
