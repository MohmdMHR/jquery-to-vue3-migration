# Contributing: standards and contracts

This file is the shared contract for everyone working in the repo (and for the AI agent that executes tasks, see `docs/ai-workflow.md`). If code and this file disagree, fix one of them in the same PR.

## Layout and ownership

| Path | What | Owner (see `docs/team-delegation.md`) |
|---|---|---|
| `legacy/` | Existing Laravel 13 app. Messy "before" code lives only under the paths marked **legacy** below. New API and Vue islands grow inside it (strangler fig). | Lead + backend |
| `app/` | Vue 3 + TypeScript rebuild of the three systems, bounded contexts in `app/src/contexts/*` | Lead, then per-context owners |
| `packages/ui` | `@demo/ui` accessible component library + Storybook | Lead (reviews), mid devs (contribute) |
| `contracts/` | Language-neutral fixtures shared by Vitest and PHPUnit, plus `openapi.yaml` | Lead + backend |
| `emails/` | Maizzle email templates, built into Blade views | Any |
| `showcase/` | Static Vue page that presents the project | Lead |
| `e2e/` | Playwright end-to-end + axe tests | Everyone |

Legacy-only paths (planted problems, never "fix" them in place; fixes happen in `app/`):
`legacy/resources/views/legacy/**`, `legacy/public/legacy-assets/**`, `legacy/app/Http/Controllers/Legacy/**`, `routes/web.php` legacy group. Every planted problem has an ID in `legacy/ISSUES.md` (`L-001` ...) and a fix in `docs/issue-map.md`.

## Domain rules (single source of truth)

- **Money** is an integer in minor units (centimes). Currency `MAD`. Never a float, never a string with a decimal point inside the domain.
- **Percentages** are integer basis points (`bps`): 20% = `2000`. Discounts 0..10000 bps.
- **Rounding**: half away from zero, once per defined step:
  1. `lineNet = quantity * unitPriceMinor`
  2. `lineDiscount = round(lineNet * lineDiscountBps / 10000)`
  3. `lineAfterDiscount = lineNet - lineDiscount`
  4. `subtotal = Σ lineAfterDiscount`
  5. `quoteDiscount = round(subtotal * quoteDiscountBps / 10000)`, allocated back to lines by largest remainder, proportional to `lineAfterDiscount`
  6. VAT is computed **per VAT rate group** on the discounted net of the group: `vat_g = round(net_g * rateBps / 10000)`
  7. `total = subtotal - quoteDiscount + Σ vat_g`
- Moroccan VAT rates allowed: `0, 700, 1000, 1400, 2000` bps.
- Quantity is an integer `1..9999`. Unit price `0..100_000_000` minor units. Max 200 lines per quote.
- The **server recomputes totals**; client totals are display only. Both implementations are checked against `contracts/fixtures/quote-totals.json`.
- Validation rules for customer profile and onboarding are mirrored in Zod (client) and Form Requests (server) and both run `contracts/fixtures/validation-cases.json`.

## Data model (MySQL in Docker, SQLite locally)

```
customers(id, name, company, email unique, phone, city, timestamps)
products(id, sku unique, name, unit_price_minor int, vat_rate_bps int, timestamps)
quotes(id, reference unique "Q-YYYY-NNNN", customer_id fk, status enum[draft,sent,accepted], discount_bps int,
       subtotal_minor, discount_minor, vat_minor, total_minor, idempotency_key unique nullable, timestamps)
quote_lines(id, quote_id fk cascade, product_id fk nullable, description, quantity int, unit_price_minor int,
            discount_bps int, vat_rate_bps int, line_total_minor int, timestamps)
onboarding_applications(id, reference unique "ONB-NNNNNN", company_name, ice char(15), legal_form enum[SARL,SA,SAS,AE],
       contact_name, email, phone, plan enum[starter,business,enterprise], accepted_terms bool, status, timestamps)
users(... + customer_id fk nullable cascade, is_staff bool default false)   // portal user: customer_id set; staff: is_staff true and no customer
```

Seed: 40 customers, 30 products, 120 quotes. All demo data is fictional (generated names, `example.test` emails, `+212 6xx` fake numbers).

## API v1 (`routes/api.php`, documented in `contracts/openapi.yaml`)

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/api/v1/customers?search=&page=` | staff | paginated, 20/page, id/name/company only |
| GET | `/api/v1/products` | staff | quotable products only |
| GET | `/api/v1/quotes?search=&status=&sort=&dir=&page=` | staff | status: draft, sent, accepted (unknown → 422); sort: reference, total_minor, created_at |
| POST | `/api/v1/quotes` | staff | header `Idempotency-Key` (uuid) required; server recomputes totals; replay returns the same quote with 200, a different body with the same key 409 |
| GET | `/api/v1/quotes/{id}` | staff | |
| GET/PUT | `/api/v1/portal/profile` | `auth:sanctum` + `can:customer` | the signed-in user's customer |
| GET | `/api/v1/portal/quotes?page=` | `auth:sanctum` + `can:customer` | the signed-in user's quotes, 50/page |
| GET | `/api/v1/portal/notifications` | `auth:sanctum` + `can:customer` | latest activity, plain data |
| POST | `/api/v1/onboarding/applications` | none, throttled 10/min | `Idempotency-Key` required |

"staff" = `auth:sanctum` + `can:staff` (`is_staff = true` and no `customer_id`; the flag is never mass-assignable). Portal routes use `auth:sanctum` + `can:customer`. Each side gets 403 on the other's routes.

Errors: Laravel's 422 shape `{ message, errors: { field: [msg] } }`.

## UI library (`@demo/ui`)

Components (all `Ui*`): `UiButton`, `UiInput`, `UiSelect`, `UiCombobox`, `UiDataTable`, `UiModal`, `UiStepper`, `UiFormField`, `UiToast` (+ `useToast`), `UiBadge`, `UiMoneyInput`, `UiTabs`, `UiAlert`, `UiSpinner`, `UiDisclosure`.
Rules: WCAG 2.2 AA, keyboard first, visible focus, labels always, `aria-*` from the APG patterns, no `!important`, Tailwind tokens from `packages/ui/src/tokens.css` only, each component has a story with autodocs and a component test with an axe check.
`UiMoneyInput` takes and emits **minor units** (`v-model: number | null`) and displays `1.234,50 MAD` (fr-MA: `.` groups, `,` decimals; same output as `formatMoney` in TS and `Money::format` in PHP). Invalid input sets the model to `null` and emits `error`; reset a field with its exposed `reset()`.

## Code standards

- TypeScript `strict` + `noUncheckedIndexedAccess`. No `any` (lint error). No non-null `!` in domain code.
- Domain code (`contexts/*/domain`) is pure: no Vue, no fetch, no Date.now() without injection.
- Layers: `ui → application → domain`; `infrastructure` implements ports declared in `application`. Lint-enforced (`no-restricted-imports`, `no-restricted-globals`, `no-restricted-syntax` in `eslint.config.js`).
- Tests first for domain and bugs (red, green, refactor). A bug fix PR starts with a failing test.
- Conventional commits (`feat(quoting): ...`). Small PRs (< 400 lines changed, excluding fixtures).
- Definition of done and review checklist: `docs/team-delegation.md`.
