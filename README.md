# Moving three business systems from jQuery to Vue 3, without stopping the business

I'm **Mohamed Mahir**, a Senior Front-End Developer. I built a jQuery + Laravel Blade version of a sales quoting tool, a customer portal and an onboarding platform, then moved all three to **Vue 3, TypeScript and Tailwind**, one page at a time. Any system goes back to its old version in seconds, with no release.

> Demo code only. No real company, client or customer data.

**[Open the live showcase](https://jquery-to-vue3-migration.pages.dev/)** · **[Try the demo](https://jquery-to-vue3-migration.pages.dev/demo/)** (runs in the browser, no server) · **[Watch a page roll back (19 s)](showcase/public/videos/rollback.mp4)** · **[Component library](https://jquery-to-vue3-migration.pages.dev/storybook/)** · **[Docs by reader](docs/README.md)**

## The result

<!-- result:start -->
- **59 of 60** known problems in the old code fixed, each proved by a test. Left open on purpose: L-039, the login page. Staff and customers all sign in through it, so it moves last: weeks 13–14 of the plan, after the portal and onboarding have run two quiet weeks on Vue ([plan](docs/migration-playbook.md))
- **17 rounds of attack** by fresh AI reviewer agents that had not written the code. They found 209 defects and my own first pass found 4. All 213 are fixed, and each one is now a test in CI
- **594 automated tests**, all passing. The money rules are checked against the same 9 hand-computed totals and 9 must-reject cases in TypeScript and in PHP. CI also runs the API suite on MySQL
- **Accessibility 54 → 100** on the quote builder (Lighthouse); every new screen passes automated WCAG 2.2 AA checks
- **26 → 0** places where the code writes raw HTML into the page (`.html()`, `innerHTML`, `{!! !!}`; old code → new code). Only the old code can put user text there
<!-- result:end -->

A script measures every number here: `node scripts/metrics.mjs` ([full tables](metrics/README.md)). Where the new code is worse, the tables say so. For example, the new pages download more than the old ones.

## How it works, in plain words

1. **Record what the old page does.** Tests run the old jQuery code and pin its behaviour, right or wrong.
2. **Build the new page behind a switch.** A Vue component replaces the old widget inside the same Laravel page; a feature flag decides which one visitors see.
3. **Turn it on, keep the way back.** If anything goes wrong, one command brings the old page back on the same address, with no release.
4. **Delete the old page** once the new one has run quietly for two weeks.

```mermaid
flowchart LR
  U[Same address] --> F{Switch on?}
  F -- yes --> V[New Vue 3 page]
  F -- no --> L[Old jQuery page]
  V --> A[Typed Laravel API]
```

More: [migration playbook](docs/migration-playbook.md) · [architecture](docs/architecture.md) · [decision records](docs/adr/README.md)

## What the role asks for, and where to see it

| The role asks for | Where it is shown |
|---|---|
| Migrate jQuery to Vue 3, knowing what is replaced | [60 catalogued problems](legacy/ISSUES.md) → [fix and proof for each](docs/issue-map.md) |
| Vue 3 Composition API, TypeScript | Every component; logic in testable [use cases](app/src/contexts/quoting/application/quote-builder.ts) |
| Reusable, documented component library | [`@demo/ui`](packages/ui/README.md): 15 accessible components in Storybook |
| Tailwind, valid and accessible HTML | WCAG 2.2 AA checks on every screen; [accessibility](docs/accessibility.md) |
| Work with Blade and Laravel APIs, with back-end developers | Vue inside Blade pages; [contract-first API workflow](docs/api-workflow.md): the front end builds on fakes typed from the contract while the back end builds the endpoint |
| Coach two mid-level developers | [Team plan](docs/team-delegation.md) and a [worked example](docs/coaching/README.md): a first ticket and its review |
| Git, CI/CD, performance | [CI](.github/workflows/ci.yml) with tests, accessibility, MySQL, security audits; [performance budget](docs/performance-budget.md) |
| Vite, Sanctum, Docker, WAMP/LAMP, Pinia, VeeValidate | [Run it four ways](docs/local-setup.md); Pinia where an island shares state (quote builder, portal); VeeValidate on onboarding |
| Maizzle | [Quote email](emails/emails/quote.vue) built into a Blade view. I hadn't used Maizzle before. I learned it for this role and built the quote email into a Blade view, with a test for escaping. |
| *Extra:* French- and Arabic-speaking users | Onboarding in French and Arabic, with right-to-left layout |
| AI tooling | Built with Claude Code under my rules: plan first, tests first, my review before anything is kept. [AI workflow](docs/ai-workflow.md) |

## The plan, phase by phase

| Phase | Ends this old problem | Gives today | Scales by |
|---|---|---|---|
| 0. Safety net | Wrong money maths, no tests | Proof the new code matches the old where it was right | One shared test case per new business rule |
| 1. Foundation | Old scripts with known security issues, copy-pasted widgets | Shared accessible components, one-command rollback | A new page is one component plus one line of setup |
| 2. Quoting first | Trusted browser prices, duplicate quotes | Totals exact to the cent, no duplicates on double click or retry | Pricing rules as small tested functions |
| 3. Portal + onboarding | Browser and server disagreeing, lost progress | One set of rules on both sides; progress survives refresh | The same pattern for every new form |
| 4. Retire | The remaining old pages | Old and new side by side on the same addresses | Delete each old page after its switch has stayed on |

Detail: [playbook](docs/migration-playbook.md) · [90-day plan](docs/90-day-plan.md)

## Where it will strain as the business grows

| Area | Risk as it grows | Already in place | Next step when needed |
|---|---|---|---|
| Speed | Some new pages download more than the old ones | Lazy loading per system, long caching, measured | Size limit enforced in CI |
| Database | Numbering and paging under heavy use | Safe retries, indexes, tested on MySQL | Sequence table, cursor paging, search engine |
| Servers | Sessions and email on every request | Stateless containers | Redis, background workers, more replicas |
| Team | One reviewer for two developers | Small changes, one-day reviews, rules in tooling | Developers review each other's modules |

All of it, with reasons: [bottlenecks](docs/bottlenecks.md)

## Try to break it

<!-- hardening:start -->
After my own first pass (4 defects), 17 rounds of fresh AI reviewer agents that had not written the code attacked it and found **209 more** (wrong money, data exposure, duplicates, race conditions, database-specific crashes, broken setups…). Each became a failing test before it was fixed: [hardening log](docs/hardening-log.md).
<!-- hardening:end -->

Your turn. Attack the new pages (`/quotes`, `/portal`, `/onboarding`) and the API (`/api/v1`, [contract](contracts/openapi.yaml)); the `/legacy` pages are broken on purpose and [already catalogued](legacy/ISSUES.md). Run it with [Docker or PHP](docs/local-setup.md) (demo logins `staff@example.test` and `portal@example.test`, password `password`, seeded locally or with `DEMO_LOGINS=true` in Docker). Found something real? Open an issue, or better, a pull request with a failing test; I fix it, keep your test and credit you in the log.

## Run it

```bash
git clone https://github.com/MohmdMHR/jquery-to-vue3-migration.git && cd jquery-to-vue3-migration
cp .env.docker.example .env.docker   # fill APP_KEY and DB_PASSWORD; set DEMO_LOGINS=true for the demo logins
docker compose --env-file .env.docker up --build   # http://localhost:8080
```

No Docker? `pnpm install && pnpm dev` runs the Vue demo on in-memory data, `pnpm storybook` the component library.

Plain PHP, LAMP, WAMP, every command: [local setup](docs/local-setup.md) · Publish the showcase: [deploy](docs/deploy.md)

## About me

Migrations are the work I know best. At JP&CO I replaced an AngularJS app with Vue, bit by bit. At Carrefour I was a core team member on the Vue 2 → Vue 3 + TypeScript migration (DDD, TDD), where features went out and came back behind feature flags a lot. At Kamera Express (SQLI) I moved Vuex to Pinia under strict TypeScript. I've used Vue in every role since 2018, and jQuery and Blade since before and alongside my first jobs. I've handled pricing, discounts and VAT in production checkouts, and I mentor junior developers.
[LinkedIn](https://www.linkedin.com/in/mohamed-mahir-0b872b89) · [GitHub](https://github.com/MohmdMHR)
