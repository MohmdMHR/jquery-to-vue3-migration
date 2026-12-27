# Architecture

**In short:** the existing Laravel site stays; Vue 3 components replace the old jQuery widgets one page at a time, talk to a typed API, and share one accessible component library. Each business area (quotes, customers, onboarding) is its own module with its own rules and tests.

## Big picture

```mermaid
flowchart LR
  subgraph Browser
    B1[Blade page] -->|data-island + data-props| I[islands/mount.ts]
    I --> Q[Quoting island]
    I --> P[Portal island]
    I --> O[Onboarding island]
    L[Legacy jQuery page] <-->|bridge:* CustomEvents| I
  end
  subgraph Laravel
    R[routes/web.php] --> C{CutoverController\nflag on?}
    C -->|yes| B1
    C -->|no| L
    API[routes/api.php v1] --> FR[Form Requests] --> D[Domain: QuoteCalculator, Phone]
    D --> DB[(MySQL / SQLite)]
  end
  Q & P & O -->|typed fetch, Idempotency-Key| API
```

## Repository

| Path | Role |
|---|---|
| `app/src/contexts/{quoting,customers,onboarding}` | Bounded contexts, each with `domain/`, `application/`, `infrastructure/`, `ui/` |
| `app/src/shared` | Money and validation rules, typed HTTP client, legacy↔Vue event bridge |
| `app/src/islands` | Registry (name → lazy component + Zod props schema) and safe mounting |
| `app/src/standalone` | Same contexts as a SPA with in-memory data (demo, no backend) |
| `packages/ui` | `@demo/ui` component library, tokens, Storybook |
| `legacy/` | The Laravel app: legacy pages (planted issues), new API, cutover routes, Vite build of the islands |
| `contracts/` | `openapi.yaml` + fixtures run by both Vitest and PHPUnit |
| `emails/` | Maizzle source → `legacy/resources/views/emails/*.blade.php` |
| `e2e/` | Playwright + axe against the real Laravel app |

## Layers inside a context

```mermaid
flowchart TB
  UI[ui/ Vue SFCs] --> APP[application/ use cases + Pinia store + ports]
  APP --> DOM[domain/ pure TS: totals, schemas, wizard]
  INF[infrastructure/ HTTP + in-memory adapters] -.implements.-> APP
```

| Layer | May import | Enforced by |
|---|---|---|
| domain | nothing outside `shared/domain` and Zod | ESLint `no-restricted-imports` (no Vue, no fetch) |
| application | domain, ports, shared http types | ESLint (no infrastructure, no UI) |
| infrastructure | application ports | review |
| ui | application, `@demo/ui` | review |

The composables (`createQuoteBuilder`, `createPortal`, `createOnboarding`) hold the logic; Pinia stores are thin wrappers that inject the gateway. Each island mounts its own Pinia, so islands never share state by accident; they talk through the event bridge. Tests call the composables with in-memory gateways, so no component has to be mounted to test a rule.

## Key decisions (each one in full in the [decision records](adr/README.md))

| Decision | Why |
|---|---|
| Strangler fig with islands, not a big-bang SPA rewrite | The business keeps working; each page can be rolled back alone |
| Integer minor units + basis points | No float drift; same numbers in JS and PHP |
| Server recomputes totals | The client is untrusted; it only sends ids, quantities, discounts |
| Shared fixtures (`contracts/fixtures`) | One file proves client and server agree on money and validation |
| Idempotency-Key on POST | Double clicks, retries and refreshes cannot create duplicates |
| Pennant flags with a global scope | One command flips a page for everyone, no deploy |
| OpenAPI → generated TS types | The contract is reviewed once and checked in CI |
| Composables + thin Pinia stores | Logic testable without components; state shared by the components of one island and inspectable in devtools (each island gets its own Pinia) |

## Test pyramid

| Level | Tool | Where | What it proves |
|---|---|---|---|
| Domain + property | Vitest, fast-check | `app/src/**/domain/*.test.ts` | Money, VAT, validation, wizard invariants |
| Characterisation | Vitest + legacy file | `app/tests/characterisation` | New code keeps what legacy did right, fixes what it did wrong |
| Application | Vitest, in-memory gateways | `app/src/**/application/*.test.ts` | Races, double submit, retries, refresh |
| Component | Testing Library + axe | `packages/ui/src/components/*.test.ts` | Keyboard, ARIA, no axe violations |
| Backend | PHPUnit | `legacy/tests` | Fixtures, Form Requests, auth, idempotency, cutover |
| E2E | Playwright + axe | `e2e/` | Real browser on the real Laravel app, WCAG 2.2 AA |
