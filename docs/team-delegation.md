# Team delegation

**In short:** who owns what, how the two mid-level developers are coached (pairing, reviews, written standards), and what "done" means. A worked example is in [coaching/](coaching/README.md).

Team in the ad: 3 developers + a principal. The front-end lead coaches 2 mid-level developers.

## Ownership

| Area | Owner | Reviewer | Notes |
|---|---|---|---|
| Architecture, shared domain (`shared/domain`), layer rules | Lead | Principal | Changes here need a short ADR in the PR description |
| `@demo/ui` component API | Lead | — | Anyone can add a component; the lead approves its API |
| Quoting context | Mid-level dev A | Lead | Pairs with the lead on the first cutover |
| Customers + onboarding contexts | Mid-level dev B | Lead | Same pattern, second wave |
| API endpoints | Back-end devs | Lead (contract) | Start from `contracts/openapi.yaml`, add fixture cases |
| E2E tests | Whoever owns the page | — | A cutover is not ready without them |

## Pairing rotation

| Week | Pair | Goal |
|---|---|---|
| 1–2 | Lead + A (driver: A) | First island end to end: tests, island, flag |
| 3–4 | Lead + B (driver: B) | Same on a portal page |
| 5+ | A + B, lead on call | Cross-review each other's context |

Pairing rule: the less experienced person drives. The lead asks questions instead of taking the keyboard.

## Review checklist (paste into the PR template)

- [ ] A failing test came first (link it), or the PR says why not
- [ ] Domain code has no Vue, fetch or `Date.now()` (lint passes)
- [ ] Money is integer minor units; no `parseFloat` on amounts
- [ ] No `v-html`, no `innerHTML`; user text renders as text
- [ ] Every input has a label; keyboard path works; axe clean
- [ ] Loading, empty, error and slow-network states handled
- [ ] Double submit and retry are safe (guard + idempotency key)
- [ ] Rollback path: which flag turns this off?
- [ ] Under ~400 changed lines (fixtures excluded)

## Definition of done

| Item | Check |
|---|---|
| Tests | Unit for rules, E2E for the flow, axe for the page |
| Contract | OpenAPI updated, `pnpm --filter @demo/app gen:api` run, fixtures extended |
| Docs | Storybook story for any new component; issue map row if a legacy issue is closed |
| Release | Behind a flag; rollback rehearsed once |
| Review | Approved by the context owner and the lead |

## Coaching

| Practice | How often | Why |
|---|---|---|
| PR reviews within one working day | Every PR | Fast feedback beats perfect feedback |
| Review comments labelled `must`, `should`, `nit` | Every review | The author knows what blocks the merge |
| 30-minute 1:1 | Weekly | Growth goals, blockers, honest feedback both ways |
| Show and tell (15 min) | Fortnightly | One pattern or bug explained by its owner |
| Written patterns in `CONTRIBUTING.md` | When a question comes up twice | Answers written once, not repeated |
