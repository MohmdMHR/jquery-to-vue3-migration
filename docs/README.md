# Documentation

**In short:** pick your path. Every page opens with a two-line summary, so you can stop there or keep reading.

## For product and business owners

| Read | To learn |
|---|---|
| [90-day plan](90-day-plan.md) | What gets delivered each month, and when the migration stops waiting on me |
| [Migration playbook](migration-playbook.md) | The safe, repeatable steps used for every page, and how a rollback works |
| [Team and coaching](team-delegation.md) | Who owns what, how the two mid-level developers grow, what "done" means ([worked example](coaching/README.md)) |
| [Bottlenecks](bottlenecks.md) | Where the design will feel strain as the business grows, and the plan for each |
| [Security](security.md) · [Accessibility](accessibility.md) | What is protected, what standard is met, how it is proven |

## For engineers

| Read | To learn |
|---|---|
| [Architecture](architecture.md) | The big picture, layers, test pyramid |
| [Decision records](adr/README.md) | Each key choice with the options weighed and the cost |
| [API workflow](api-workflow.md) | Contract first: propose, build in parallel (front end on typed in-memory fakes), prove with shared fixtures |
| [Issue map](issue-map.md) | Every legacy problem → its fix → the test that proves it |
| [Performance budget](performance-budget.md) · [Measured metrics](../metrics/README.md) | Numbers, including where the new code is worse |
| [Hardening log](hardening-log.md) | Every defect found by fresh AI reviewer agents, with its test and fix |
| [CONTRIBUTING](../CONTRIBUTING.md) | Domain rules, data model, API table, code standards |
| [AI workflow](ai-workflow.md) | How AI is used under human control |
| [Run it](local-setup.md) · [Deploy](deploy.md) | Docker, plain PHP, LAMP, WAMP; Cloudflare Pages or Vercel for the showcase |

## For reviewers who want to break it

Start at [Try to break it](../README.md#try-to-break-it), check the [hardening log](hardening-log.md) for what has already been tried, then attack the new code.

## Repository map

| Path | What |
|---|---|
| `app/` | Vue 3 + TypeScript, one module per business area (`quoting`, `customers`, `onboarding`), each split into domain / application / infrastructure / ui |
| `packages/ui/` | `@demo/ui` accessible component library + Storybook |
| `legacy/` | Laravel 13: the legacy pages (problems planted on purpose), the new API, the cutover switch, flags, mail |
| `contracts/` | OpenAPI contract + test cases shared by the TypeScript and PHP test suites |
| `e2e/` | Browser tests (Playwright) with accessibility scans |
| `emails/` | Maizzle email source |
| `showcase/` | The presentation page (static) |
| `scripts/` | Metrics, screenshots, rollback recording, freshness check |
