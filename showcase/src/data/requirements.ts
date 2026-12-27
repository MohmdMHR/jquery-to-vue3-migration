/** Requirement (paraphrased from the job ad) → what in this repo shows it. */
export const REPO = 'https://github.com/MohmdMHR/jquery-to-vue3-migration'
export const file = (path: string) => `${REPO}/blob/main/${path}`

export interface Requirement {
  ask: string
  group: 'Core' | 'Technical' | 'Nice to have'
  shown: string
  career: string
  links: { label: string; path: string }[]
}

export const requirements: Requirement[] = [
  {
    group: 'Core',
    ask: 'Migrate legacy jQuery code to Vue 3, and know what you are replacing',
    shown: 'A deliberately messy jQuery + Blade version of the three systems (60 catalogued problems), rebuilt in Vue 3. Characterisation tests run the untouched legacy maths next to the new domain, pinning what was right and proving each bug is gone.',
    career: 'Vue 2 → Vue 3 + TypeScript migration (DDD, TDD) as a core team member at Carrefour; an AngularJS app gradually replaced by a new Vue app at JP&CO; jQuery and Laravel Blade used hands-on before and alongside my first jobs.',
    links: [
      { label: 'legacy/ISSUES.md', path: 'legacy/ISSUES.md' },
      { label: 'Issue map', path: 'docs/issue-map.md' },
      { label: 'Characterisation tests', path: 'app/tests/characterisation/quote-calc.characterisation.test.ts' },
    ],
  },
  {
    group: 'Core',
    ask: 'Vue 3 Composition API in production',
    shown: 'Every component uses <script setup lang="ts"> with strict TypeScript. Use cases are plain composables, wrapped in Pinia stores, so they are tested without mounting components.',
    career: 'Vue in every role since 2018; Vue 3 / Nuxt 3 with the Composition API at Cactus Gaming and Vue 3 + TypeScript at Carrefour.',
    links: [{ label: 'quote-builder.ts', path: 'app/src/contexts/quoting/application/quote-builder.ts' }],
  },
  {
    group: 'Core',
    ask: 'Build and maintain reusable component libraries, with references and documentation, without losing legacy logic',
    shown: '@demo/ui: 15 accessible components on Tailwind design tokens, each with a Storybook page (props, events, slots, examples), component tests and an axe check.',
    career: 'Wrote a whole design system on Vue Storefront at Gear9 (inwi); Storybook at Carrefour and Atos; multi-brand design tokens at Cactus Gaming.',
    links: [
      { label: 'packages/ui', path: 'packages/ui/README.md' },
      { label: 'Open Storybook', path: '__storybook__' },
    ],
  },
  {
    group: 'Core',
    ask: 'Strong Tailwind CSS, valid W3C markup, accessible to users',
    shown: 'Tokens defined once (tokens.css, AA contrast pairs computed), no !important, WCAG 2.2 AA axe scans in E2E on every migrated page with zero violations, keyboard-only test paths.',
    career: 'Tailwind at Cactus Gaming; WCAG accessibility work part of front-end delivery on every project.',
    links: [
      { label: 'Accessibility notes', path: 'docs/accessibility.md' },
      { label: 'tokens.css', path: 'packages/ui/src/tokens.css' },
    ],
  },
  {
    group: 'Core',
    ask: 'Work with and extend Laravel Blade views; write or co-design Laravel API endpoints',
    shown: 'Vue islands mount inside Blade pages through Vite + laravel-vite-plugin. A typed v1 API with Form Requests, Sanctum for the portal, OpenAPI contract and generated TypeScript types, idempotent POSTs, PHP tests.',
    career: 'Laravel REST APIs maintained and refactored at JP&CO; Laravel contributions (DTOs, controllers, atomic transactions) at Cactus Gaming.',
    links: [
      { label: 'routes/api.php', path: 'legacy/routes/api.php' },
      { label: 'openapi.yaml', path: 'contracts/openapi.yaml' },
      { label: 'CutoverController', path: 'legacy/app/Http/Controllers/Cutover/CutoverController.php' },
      { label: 'Contract-first API workflow', path: 'docs/api-workflow.md' },
    ],
  },
  {
    group: 'Core',
    ask: 'Coach two mid-level developers: reviews, pairing, documented standards',
    shown: 'Ownership per bounded context, a pairing rotation, a review checklist, a definition of done, and standards enforced by lint (layer boundaries) rather than by memory.',
    career: 'Mentored junior developers and interns at Gear9 and JP&CO. Reviewed merge requests as routine.',
    links: [
      { label: 'Team delegation', path: 'docs/team-delegation.md' },
      { label: 'Worked example: ticket + review', path: 'docs/coaching/README.md' },
      { label: 'CONTRIBUTING.md', path: 'CONTRIBUTING.md' },
    ],
  },
  {
    group: 'Technical',
    ask: 'TypeScript, modern CSS, Git workflow and CI/CD basics',
    shown: 'Strict TypeScript with noUncheckedIndexedAccess, small conventional commits, GitHub Actions: lint, types, unit, PHP, E2E + axe, Storybook and Docker builds.',
    career: 'CI/CD with GitHub Actions at Cactus Gaming; GitFlow and branch-naming standards introduced at SQLI.',
    links: [{ label: 'ci.yml', path: '.github/workflows/ci.yml' }],
  },
  {
    group: 'Technical',
    ask: 'Performance optimisation',
    shown: 'One lazy chunk per system, measured page weight and Lighthouse for legacy vs migrated pages, including where the new page is heavier and why.',
    career: 'Core Web Vitals sprint at Kamera Express (code splitting, lazy loading, image caching).',
    links: [{ label: 'Performance budget', path: 'docs/performance-budget.md' }],
  },
  {
    group: 'Technical',
    ask: 'Laravel ecosystem (Vite, Sanctum), Docker, WAMP or LAMP',
    shown: 'laravel-vite-plugin, Sanctum SPA auth, Pennant feature flags; docker-compose (nginx, php-fpm, MySQL) plus written WAMP and LAMP setups.',
    career: 'WAMP and LAMP used; Docker as working knowledge.',
    links: [{ label: 'docker-compose.yml', path: 'docker-compose.yml' }, { label: 'README: run it', path: 'README.md' }],
  },
  {
    group: 'Technical',
    ask: 'Pinia, VeeValidate, testing frameworks',
    shown: 'Pinia stores where an island shares state (quoting, portal), VeeValidate + Zod on the onboarding wizard, Vitest (unit, property-based with fast-check, characterisation), Playwright E2E.',
    career: 'Introduced Pinia and migrated Vuex to Pinia at Kamera Express; VeeValidate used; Vitest + Playwright at Cactus Gaming.',
    links: [{ label: 'Tests overview', path: 'docs/architecture.md' }],
  },
  {
    group: 'Nice to have',
    ask: 'Maizzle',
    shown: 'A quote email written in Maizzle and built straight into a Blade view, rendered by a Laravel Mailable and tested for escaping. Learned for this role: I had not used Maizzle before.',
    career: 'Not used before this role. Learned and built here.',
    links: [{ label: 'emails/quote.vue', path: 'emails/emails/quote.vue' }],
  },
  {
    group: 'Nice to have',
    ask: 'AI application interfaces, rapid prototyping',
    shown: 'Built with Claude Code under guardrails I set: plan first, tests first, CI gates, and my review on every change. I own the architecture and every decision.',
    career: 'Introduced an agentic Claude Code workflow with custom skills, TDD and CI quality gates at Cactus Gaming; a Claude API chatbot in a Laravel + Nuxt back office.',
    links: [{ label: 'AI workflow', path: 'docs/ai-workflow.md' }, { label: 'Decision records', path: 'docs/adr/README.md' }],
  },
  {
    group: 'Nice to have',
    ask: 'Extra: French- and Arabic-speaking users',
    shown: 'The onboarding island in English, French and Arabic. Arabic switches to right-to-left; the component library uses logical CSS, so the layout mirrors without per-language styles. Checked by an axe scan in Arabic.',
    career: 'Right-to-left implemented on three sites at Gear9; English, French and Arabic spoken.',
    links: [{ label: 'i18n module', path: 'app/src/shared/i18n/index.ts' }],
  },
]
