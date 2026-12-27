# Migration playbook

**In short:** the same safe steps for every page: record what the old page does, build the new one behind a switch, test it, turn it on, and delete the old page only when the new one has proven itself.

The repeatable steps used for each page. Short on purpose: it is a checklist, not an essay.

## 1. Audit

| Look at | Output |
|---|---|
| Every route and Blade view | Page inventory (below) |
| Every `<script>` and jQuery plugin, with versions | Plugin map, version conflicts (L-017) |
| AJAX endpoints and what they trust | Security list (L-014, L-015) |
| Money, validation, state | Rules to pin with characterisation tests |
| Accessibility (axe on each page) | Baseline score |

## 2. Inventory and risk ranking

| Page | Business value | Risk today | Coupling | Order |
|---|---|---|---|---|
| Quote builder | High (revenue) | High (money bugs, XSS, duplicates) | Low (own page) | **1** |
| Quote list | Medium | Medium (N+1, slow sort) | Low | 2 |
| Customer portal | Medium | High (validation mismatch, leaks) | Medium (login) | 3 |
| Onboarding | High (new customers) | High (no server validation) | Low | 4 |
| Login | Medium | Medium (L-039) | High (shared session) | 5 |

Rule: **value × risk, then lowest coupling first.** A page with little coupling teaches the team the pattern cheaply.

## 3. Per page

```mermaid
flowchart LR
  A[Characterisation tests on legacy logic] --> B[Domain + use cases, test first]
  B --> C[API endpoint + Form Request + fixture]
  C --> D[Island behind a flag, legacy link as fallback]
  D --> E[E2E + axe]
  E --> F[Flag on for the team]
  F --> G[Flag on for everyone]
  G --> H[Two quiet weeks: delete legacy page and assets]
```

Definition of ready for a cutover: E2E green, axe clean, server and client fixtures green, rollback rehearsed once (`flags:set <flag> off`).

## 4. Phases

| Phase | Weeks | Done when |
|---|---|---|
| 0. Safety net | 1–3 | Characterisation tests on money and validation; CI gates; Vite next to legacy assets |
| 1. Foundation | 2–5 | Component library v0 (form fields, buttons, table); event bridge; flags |
| 2. Quoting | 4–8 | Builder and list on Vue for everyone |
| 3. Portal + onboarding | 7–12 | Both on Vue; login migration planned |
| 3b. Login (L-039) | 13–14 | After two quiet weeks of portal and onboarding on Vue: Vue login form, throttling, one message for a wrong email or password |
| 4. Retire | rolling | Legacy assets deleted page by page; jQuery removed from the layout last |

## 5. Rollback

| Situation | Action | Time |
|---|---|---|
| Bug on a migrated page | `php artisan flags:set quotes.vue off` | seconds, no deploy |
| Island bundle fails to load | Automatic: the fallback link to the legacy page stays in place | instant |
| Bad island props from Blade | Automatic: Zod rejects them, island does not mount, `bridge:island:fallback` is emitted | instant |
| API change breaks the client | CI blocks it (`check:api` diff + shared fixtures) | before merge |

## 6. Communication between old and new

`app/src/shared/bridge/event-bridge.ts`: typed `CustomEvent`s on `window` (`bridge:quote:saved`, `bridge:customer:selected`…). Legacy code listens with `$(window).on('bridge:quote:saved', …)`; Vue subscribes with `on()` and unsubscribes on unmount. Add the event type first, then use it on both sides.
