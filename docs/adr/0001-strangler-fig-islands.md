# 0001 · Migrate page by page with Vue islands (strangler fig)

**Decision:** keep the existing Laravel/Blade pages and replace their jQuery widgets with Vue components ("islands") one page at a time, each behind a feature flag. No big-bang rewrite.

**Problem.** Three business systems run on jQuery + Blade. The business cannot stop for months while a new front-end is built, and a single launch day concentrates all the risk.

| Option | For | Against |
|---|---|---|
| Rewrite as one Vue SPA | Clean slate, one architecture | Months with no delivered value; all risk on launch day; two codebases to maintain meanwhile |
| Vue islands inside Blade (chosen) | Value every few weeks; any page rolls back alone; same URLs, SEO and auth | Two stacks coexist for a while; needs discipline to delete legacy pages |
| Keep jQuery, refactor in place | No new tooling | Does not fix the root problems (DOM as state, no tests, no components) |

**Consequences.** Every page is migrated with the same steps ([playbook](../migration-playbook.md)). Old and new talk through a typed event bridge. Legacy pages are deleted two quiet weeks after their cutover, otherwise the cost of two stacks never ends.
