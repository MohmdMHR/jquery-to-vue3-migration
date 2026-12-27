# AI workflow: I orchestrate, Claude Code executes

**In short:** I design, decide and review; Claude Code writes much of the code under strict rules (plan first, tests first, automatic checks). Nothing is kept until it passes the checks and my review.

I own the architecture, the plan, the rules and every decision. Claude Code writes much of the code inside guardrails I set. Nothing is kept until it passes the gates and my review.

```mermaid
flowchart LR
  A[I write the goal, constraints, done-criteria] --> B[Plan first: the agent proposes, I correct]
  B --> C[Tests first: failing test for the rule or bug]
  C --> D[Agent implements in small steps]
  D --> E{Gates: lint, types, unit, PHP, E2E, axe}
  E -- red --> D
  E -- green --> F[I review the diff]
  F -- changes --> D
  F -- ok --> G[Small commit]
```

## Guardrails used in this repo

| Guardrail | Where it lives |
|---|---|
| Written contract the agent must follow | `CONTRIBUTING.md` (money rules, layers, API, UI rules) |
| Boundaries checked by tools, not trust | ESLint layer rules, `vue/no-v-html`, strict TypeScript |
| Shared fixtures as the source of truth | `contracts/fixtures/*.json` run in TS and PHP |
| Tests before code | Domain and bug fixes start with a failing test |
| Independent review | Each hardening round used a fresh reviewer agent that had not written the code; it wrote failing tests, I decided what was real and how to fix it ([hardening-log.md](hardening-log.md)) |
| Measured claims only | `scripts/metrics.mjs` produces every number in the README result block and `metrics/README.md`; other docs link there instead of repeating figures |
| Human decisions | Architecture, cutover order, trade-offs (e.g. keeping L-039 open) are mine |

## How I would use it with the team

- Same gates for human and AI code: the CI does not care who typed it.
- Prompts and skills shared in the repo, so a mid-level developer gets the same guardrails I use.
- AI for the repetitive parts (test scaffolding, story files, typed API clients); people for design, review and anything touching money or security.
- Every AI-written PR is reviewed like any other, with the same checklist ([team-delegation.md](team-delegation.md)).
