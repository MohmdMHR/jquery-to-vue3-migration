# Performance budget

**In short:** how fast the new pages are, measured, including where they are heavier than the old jQuery pages and the plan to fix that.

All numbers come from `node scripts/metrics.mjs` (see `metrics/README.md`). Measured locally with `php artisan serve` and Chrome; treat them as relative, not absolute.

## Budget (targets for migrated pages; not yet enforced by CI, see "Next optimisations" 4)

| Metric | Budget | Why |
|---|---|---|
| Shared runtime (Vue, Pinia, Zod, UI base), gzip | ≤ 50 KB | Cached once, reused by every page |
| Per-system lazy chunk, gzip | ≤ 20 KB | Each page pays only for itself |
| Lighthouse performance (desktop) | ≥ legacy score, target 90 | No regression is the cutover rule; onboarding is 4 points under legacy today and is the open item |
| Lighthouse accessibility | 100 | Achieved on all measured pages |
| Total blocking time | ≤ 200 ms | Typing in the quote builder must stay smooth |

## Where we are

See the page-weight table in `metrics/README.md`. Honest reading:

- The **quote builder** is about 4 KB heavier than legacy, even though legacy loads two jQuery copies (L-017); all four migrated pages are heavier today ([measured](../metrics/README.md)).
- **Quote list, portal and onboarding** ship more bytes than their jQuery pages. The difference is the shared Vue runtime and Zod, loaded once and cached; each system's own chunk is small. Onboarding's chunk is the largest (VeeValidate).
- Lighthouse performance is above legacy on the quote builder and list, and slightly below on onboarding (see the table).

## What makes it fast

| Technique | Where |
|---|---|
| One lazy chunk per system | `app/src/islands/registry.ts` (`() => import(...)`) |
| Module scripts, no render-blocking `<head>` scripts (L-053) | `@vite` in `resources/views/app/layout.blade.php` |
| Long-term caching of hashed assets | `docker/nginx/default.conf` (`/build/` immutable) |
| Catalogue loaded once instead of one request per line (L-010) | `quote-builder.ts#loadProducts` |
| Server-side paging and sorting (L-016) | `QuoteController@index` |
| Debounced, abortable search | `quote-list.ts`, `quote-builder.ts` |

## Next optimisations (not done yet)

1. Load VeeValidate only on the onboarding chunk's steps that need it, or validate with the domain schemas alone.
2. Move island prop validation off Zod for islands without props (removes Zod from the quote-list path).
3. Preload the shared runtime chunk with `<link rel="modulepreload">` on Blade pages.
4. Add a size check (e.g. `size-limit`) to CI so the budget fails the build instead of being read in a report.
