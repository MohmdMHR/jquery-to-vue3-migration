import { block, lines } from './extract'
import quoteCalc from '@repo/legacy/public/legacy-assets/js/quote-calc.js?raw'
import quoteCreate from '@repo/legacy/public/legacy-assets/js/quote-create.js?raw'
import autocomplete from '@repo/legacy/public/legacy-assets/js/jquery.autocomplete-lite.js?raw'
import onboardingJs from '@repo/legacy/public/legacy-assets/js/onboarding.js?raw'
import portalJs from '@repo/legacy/public/legacy-assets/js/portal.js?raw'
import totalsTs from '@repo/app/src/contexts/quoting/domain/totals.ts?raw'
import builderTs from '@repo/app/src/contexts/quoting/application/quote-builder.ts?raw'
import onboardingTs from '@repo/app/src/contexts/onboarding/application/onboarding.ts?raw'
import validationTs from '@repo/app/src/shared/domain/validation.ts?raw'
import sharedRules from '@repo/legacy/app/Http/Requests/Api/Concerns/SharedRules.php?raw'
import mountTs from '@repo/app/src/islands/mount.ts?raw'
import bladeHost from '@repo/legacy/resources/views/app/quotes-create.blade.php?raw'
import cutover from '@repo/legacy/app/Http/Controllers/Cutover/CutoverController.php?raw'
import fixtures from '@repo/contracts/fixtures/quote-totals.json'

export interface Comparison {
  id: string
  title: string
  issues: string[]
  legacy: { file: string; code: string }
  migrated: { file: string; code: string }
  why: string
}

export const comparisons: Comparison[] = [
  {
    id: 'money',
    title: 'Quote totals: float maths → integer domain',
    issues: ['L-002', 'L-003', 'L-004', 'L-005'],
    legacy: { file: 'legacy/public/legacy-assets/js/quote-calc.js', code: block(quoteCalc, /window\.calcQuoteTotals = function/) },
    migrated: { file: 'app/src/contexts/quoting/domain/totals.ts', code: block(totalsTs, /^export function computeQuoteTotals/, 45) },
    why: 'Centimes as integers, one rounding rule, discount before VAT, VAT grouped by the real rate. The same hand-computed fixtures run against this TypeScript and the PHP calculator, so the browser and the server can never disagree.',
  },
  {
    id: 'race',
    title: 'Customer search: race condition → latest wins',
    issues: ['L-009', 'L-012'],
    legacy: { file: 'legacy/public/legacy-assets/js/jquery.autocomplete-lite.js', code: lines(autocomplete, /\$input\.bind\('keyup'/, 22) },
    migrated: { file: 'app/src/contexts/quoting/application/quote-builder.ts', code: block(builderTs, /async function searchCustomers/) },
    why: 'Every keystroke used to fire a request, and a slow early answer overwrote a fast later one. Now the previous request is aborted and stale answers are dropped. Results render as text, never as HTML.',
  },
  {
    id: 'submit',
    title: 'Saving: double submit + trusted totals → guarded, idempotent',
    issues: ['L-013', 'L-014', 'L-026'],
    legacy: { file: 'legacy/public/legacy-assets/js/quote-create.js', code: block(quoteCreate, /^function saveQuote/) },
    migrated: { file: 'app/src/contexts/quoting/application/quote-builder.ts', code: block(builderTs, /async function save\(\)/, 45) },
    why: 'The client sends ids and quantities only; the server recomputes. A double click is ignored, and a retry after a lost response reuses the Idempotency-Key, so the server replays the first quote instead of creating a second one.',
  },
  {
    id: 'validation',
    title: 'Validation: two different phone rules → one shared contract',
    issues: ['L-028', 'L-045'],
    legacy: { file: 'legacy/public/legacy-assets/js/portal.js', code: lines(portalJs, /var phone = \$\('#phone'\)\.val\(\)/, 6) },
    migrated: { file: 'app/src/shared/domain/validation.ts + SharedRules.php', code: `${lines(validationTs, /^export const MOROCCAN_PHONE/, 1)}\n\n// legacy/app/Http/Requests/Api/Concerns/SharedRules.php\n${block(sharedRules, /protected function phoneRules/)}` },
    why: 'The browser accepted numbers the server then refused. Now Zod and the Laravel Form Request apply the same rule, and one fixture file of valid and invalid cases runs against both in CI.',
  },
  {
    id: 'onboarding',
    title: 'Onboarding submit: callback pyramid → one awaited, idempotent call',
    issues: ['L-046', 'L-047', 'L-049'],
    legacy: { file: 'legacy/public/legacy-assets/js/onboarding.js', code: block(onboardingJs, /^function submitOnboarding/) },
    migrated: { file: 'app/src/contexts/onboarding/application/onboarding.ts', code: block(onboardingTs, /async function submit\(/, 55) },
    why: 'Four nested requests with swallowed errors became one request with typed errors. The idempotency key is kept in sessionStorage, so even a refresh mid-request cannot create a duplicate application.',
  },
  {
    id: 'island',
    title: 'Strangler fig: a Vue island inside the existing Blade page',
    issues: ['L-019', 'L-051'],
    legacy: { file: 'legacy/app/Http/Controllers/Cutover/CutoverController.php', code: block(cutover, /public function quotesCreate/) },
    migrated: { file: 'legacy/resources/views/app/quotes-create.blade.php + app/src/islands/mount.ts', code: `${bladeHost.trim()}\n\n// app/src/islands/mount.ts (excerpt)\n${block(mountTs, /^export async function mountIsland/, 22)}` },
    why: 'Same URL, one flag. On: the Vue island mounts (props validated with Zod, legacy link kept as fallback if the bundle fails). Off: the untouched legacy page renders. Rollback is a single artisan command, no deploy.',
  },
]

export const fixtureCount = { valid: fixtures.valid.length, invalid: fixtures.invalid.length }
