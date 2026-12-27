# 0005 · Global feature flags with Laravel Pennant

**Decision:** each migrated page has one flag (`quotes.vue`, `portal.vue`, `onboarding.vue`), read with one fixed global scope. Flipping it switches the page for everyone; `php artisan flags:set quotes.vue off` is the rollback.

**Problem.** A cutover must be reversible in seconds, without a deploy, and the same URL must keep working.

| Option | For | Against |
|---|---|---|
| Env variables only | Simple | A change needs a restart or deploy |
| A SaaS flag service | Targeting, dashboards | Cost, external dependency, data leaves the company |
| Pennant, global scope (chosen) | First-party Laravel, stored in the DB, one command | No per-user rollout out of the box (can be added per flag) |

**Consequences.** `.env` values are defaults only; the stored value wins once read (documented). Each flag is removed once its legacy page is deleted.
