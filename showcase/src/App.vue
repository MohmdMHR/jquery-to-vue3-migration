<script setup lang="ts">
import { computed, ref } from 'vue'
import { UiBadge, UiDisclosure, UiTabs } from '@demo/ui'
import metrics from '@repo/metrics/metrics.json'
import CodeCompare from './components/CodeCompare.vue'
import StatTile from './components/StatTile.vue'
import StranglerDiagram from './components/StranglerDiagram.vue'
import Snapshots from './components/Snapshots.vue'
import RollbackVideo from './components/RollbackVideo.vue'
import { comparisons, fixtureCount } from './data/snippets'
import { file, REPO, requirements } from './data/requirements'
import { delegation, phases } from './data/plan'
import { ownPass, reviewRounds, rounds, totalFound } from './data/hardening'

const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`
// computed, never hard-coded: the label says "all green" only when every suite in metrics.json passed
const allGreen = computed(() => metrics.appTests.failed === 0 && metrics.uiTests.failed === 0 && metrics.phpTests.failures === 0 && (metrics.e2eTests?.failed ?? 0) === 0)
const resolved = computed(() => (metrics.issues.byStatus.Fixed ?? 0) + (metrics.issues.byStatus['Fixed (migrated pages)'] ?? 0))
const groups = ['Core', 'Technical', 'Nice to have'] as const
const tab = ref<string>('Core')
const tabs = groups.map((g) => ({ id: g, label: g }))
const openReq = ref<Record<number, boolean>>({})
const link = (path: string) => (path === '__storybook__' ? './storybook/' : file(path))

const nav = [
  ['#big-picture', 'Big picture'],
  ['#requirements', 'Requirements'],
  ['#running', 'See it running'],
  ['#before-after', 'Before / after'],
  ['#metrics', 'Metrics'],
  ['#plan', '90-day plan'],
  ['#team', 'Team'],
  ['#hardening', 'Hardening'],
] as const
</script>

<template>
  <a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-20 focus:rounded focus:bg-surface focus:p-2">Skip to content</a>
  <header class="sticky top-0 z-10 border-b border-border bg-surface/95 backdrop-blur">
    <nav aria-label="Sections" class="mx-auto flex max-w-6xl gap-1 overflow-x-auto p-2 text-sm">
      <a v-for="[href, label] in nav" :key="href" :href="href" class="whitespace-nowrap rounded px-3 py-2 font-medium text-ink-700 hover:bg-surface-muted">{{ label }}</a>
      <a href="./demo/" class="ml-auto whitespace-nowrap rounded bg-brand-700 px-3 py-2 font-medium text-white hover:bg-brand-800">Try the demo</a>
    </nav>
  </header>

  <main id="main" class="mx-auto flex max-w-6xl flex-col gap-16 px-4 py-10 md:px-6">
    <!-- 1. big picture -->
    <section id="big-picture" aria-labelledby="h-hero" class="flex flex-col gap-6">
      <p class="text-sm font-semibold uppercase tracking-wide text-brand-700">Senior Front-End Developer · jQuery + Blade → Vue 3</p>
      <h1 id="h-hero" class="max-w-4xl text-3xl font-bold leading-tight text-ink-900 md:text-5xl">How I'd move your jQuery pages to Vue 3 without stopping the business, shown in code you can run.</h1>
      <p class="max-w-3xl text-lg text-ink-700">
        I built a messy jQuery + Laravel Blade version of a quoting tool, a customer portal and an onboarding platform, then moved all three to Vue 3, TypeScript, Tailwind and Pinia, one page at a time. The old page stays on the same address behind a switch until the new one has proved itself. If it misbehaves, one command brings the old page back. (Engineers call this the strangler-fig pattern.) Demo code only: no real company, client or customer data.
      </p>
      <div class="flex flex-wrap gap-3">
        <a href="./demo/" class="rounded-lg bg-brand-700 px-4 py-2 font-medium text-white hover:bg-brand-800">Try the demo</a>
        <a href="#rollback" class="rounded-lg border border-brand-700 px-4 py-2 font-medium text-brand-700 hover:bg-brand-50">Watch a rollback (19 s)</a>
        <a :href="REPO" class="rounded-lg border border-brand-700 px-4 py-2 font-medium text-brand-700 hover:bg-brand-50">Read the code</a>
        <a href="./storybook/" class="rounded-lg border border-brand-700 px-4 py-2 font-medium text-brand-700 hover:bg-brand-50">Component library</a>
      </div>
      <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile :value="`${resolved}/${metrics.issues.catalogued}`" label="legacy problems fixed" :note="`open: ${metrics.issues.open.join(', ') || 'none'}, the login page, left open on purpose: everyone signs in through it, so it moves last, in weeks 13–14 of the plan`" />
        <StatTile :value="metrics.totalTests" :label="allGreen ? 'automated tests, all green' : 'automated tests'" note="unit, property, characterisation, component, PHP, E2E" />
        <StatTile :value="metrics.lighthouse?.[0] ? `${metrics.lighthouse[0].legacy.accessibility} → ${metrics.lighthouse[0].migrated.accessibility}` : '–'" label="Lighthouse accessibility" note="quote builder, legacy → Vue" />
        <StatTile :value="`${metrics.hygiene.htmlInjection.legacy} → ${metrics.hygiene.htmlInjection.migrated}`" label="places the code writes raw HTML into the page" note=".html(), innerHTML, {!! !!}, v-html" />
      </div>
      <StranglerDiagram />
    </section>

    <!-- 2. requirements -->
    <section id="requirements" aria-labelledby="h-req" class="flex flex-col gap-4">
      <h2 id="h-req" class="text-2xl font-bold text-ink-900">Your requirements, one by one</h2>
      <p class="max-w-3xl text-ink-700">Each line: what the role asks for, what this repo shows, and where I have done it before. Open a line for the files.</p>
      <UiTabs v-model="tab" :tabs="tabs" label="Requirement groups">
        <template v-for="g in groups" :key="g" #[g]>
          <ul class="flex flex-col gap-3">
            <li v-for="r in requirements.filter((x) => x.group === g)" :key="r.ask" class="rounded-xl border border-border bg-surface p-4">
              <p class="font-semibold text-ink-900">{{ r.ask }}</p>
              <p class="mt-1 text-ink-700">{{ r.shown }}</p>
              <UiDisclosure v-model:open="openReq[requirements.indexOf(r)]" label="Evidence and experience">
                <div class="mt-2 flex flex-col gap-2 text-sm">
                  <p><span class="font-medium">Where I have done it:</span> {{ r.career }}</p>
                  <p class="flex flex-wrap gap-2"><a v-for="l in r.links" :key="l.path" :href="link(l.path)" class="rounded border border-border px-2 py-1 underline hover:bg-surface-muted">{{ l.label }}</a></p>
                </div>
              </UiDisclosure>
            </li>
          </ul>
        </template>
      </UiTabs>
    </section>

    <!-- 2b. snapshots of the running app -->
    <section id="running" aria-labelledby="h-run" class="flex flex-col gap-4">
      <h2 id="h-run" class="text-2xl font-bold text-ink-900">See both versions running</h2>
      <p class="max-w-3xl text-ink-700">The same Laravel app serves both: <code>/legacy/…</code> keeps the jQuery pages, and the business URLs show the Vue islands while their flag is on.</p>
      <Snapshots />
      <h3 id="rollback" class="mt-4 scroll-mt-16 text-lg font-semibold text-ink-900">Cutover and rollback, live</h3>
      <RollbackVideo />
    </section>

    <!-- 3. before / after -->
    <section id="before-after" aria-labelledby="h-ba" class="flex flex-col gap-4">
      <h2 id="h-ba" class="text-2xl font-bold text-ink-900">Legacy vs migrated, real code from the repo</h2>
      <p class="max-w-3xl text-ink-700">The snippets are pulled from the repository files when this page is built, so they cannot drift from the code. The money rules are checked by {{ fixtureCount.valid }} hand-computed totals and {{ fixtureCount.invalid }} must-reject cases that run in both TypeScript and PHP.</p>
      <CodeCompare v-for="c in comparisons" :key="c.id" :item="c" />
    </section>

    <!-- 4. metrics -->
    <section id="metrics" aria-labelledby="h-metrics" class="flex flex-col gap-4">
      <h2 id="h-metrics" class="text-2xl font-bold text-ink-900">Measured, not estimated</h2>
      <p class="max-w-3xl text-ink-700">Produced by <code>node scripts/metrics.mjs</code> on my machine ({{ metrics.machine }}, {{ new Date(metrics.measuredAt).toLocaleDateString('en-GB') }}). Where the new page is worse, it says so.</p>
      <div class="grid gap-3 md:grid-cols-4">
        <StatTile :value="metrics.appTests.tests" label="app tests" :note="`${metrics.appTests.characterisation} characterisation, coverage ${metrics.appCoverage.lines}% lines`" />
        <StatTile :value="metrics.uiTests.tests" label="component library tests" note="behaviour, keyboard, axe" />
        <StatTile :value="metrics.phpTests.tests" label="Laravel tests" note="shared fixtures, API, cutover, email" />
        <StatTile :value="metrics.e2eTests?.tests ?? '–'" label="E2E tests" :note="`${metrics.e2eTests?.axeScans ?? 0} WCAG 2.2 AA axe scans`" />
      </div>
      <div class="overflow-x-auto rounded-xl border border-border">
        <table class="w-full text-left text-sm">
          <caption class="p-3 text-left font-semibold text-ink-900">Lighthouse, desktop, median of 3 runs (legacy → migrated)</caption>
          <thead class="bg-surface-muted"><tr><th scope="col" class="p-3">Page</th><th scope="col" class="p-3">Performance</th><th scope="col" class="p-3">Accessibility</th><th scope="col" class="p-3">Best practices</th></tr></thead>
          <tbody>
            <tr v-for="l in metrics.lighthouse ?? []" :key="l.system" class="border-t border-border">
              <th scope="row" class="p-3 font-medium">{{ l.system }}</th>
              <td class="p-3 tabular-nums">{{ l.legacy.performance }} → {{ l.migrated.performance }}</td>
              <td class="p-3 tabular-nums">{{ l.legacy.accessibility }} → {{ l.migrated.accessibility }}</td>
              <td class="p-3 tabular-nums">{{ l.legacy.bestPractices }} → {{ l.migrated.bestPractices }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="overflow-x-auto rounded-xl border border-border">
        <table class="w-full text-left text-sm">
          <caption class="p-3 text-left font-semibold text-ink-900">JS + CSS loaded per page in Chrome (gzip), legacy → migrated</caption>
          <thead class="bg-surface-muted"><tr><th scope="col" class="p-3">Page</th><th scope="col" class="p-3">Legacy</th><th scope="col" class="p-3">Migrated</th><th scope="col" class="p-3">Requests</th></tr></thead>
          <tbody>
            <tr v-for="p in metrics.pages ?? []" :key="p.system" class="border-t border-border">
              <th scope="row" class="p-3 font-medium">{{ p.system }}</th>
              <td class="p-3 tabular-nums">{{ kb(p.legacy.totalGzip) }}</td>
              <td class="p-3 tabular-nums">{{ kb(p.migrated.totalGzip) }}</td>
              <td class="p-3 tabular-nums">{{ p.legacy.requests }} → {{ p.migrated.requests }}</td>
            </tr>
          </tbody>
        </table>
        <p class="p-3 text-sm text-ink-600">Where the new pages are worse: all four download more today than the jQuery ones, because the Vue runtime, Pinia and Zod come with them. That shared part is cached once for every page, and each system then adds only its own lazy chunk. What I'd cut next, and the size limit CI should enforce, are in <a class="underline" :href="file('docs/performance-budget.md')">performance-budget.md</a>.</p>
      </div>
      <div class="overflow-x-auto rounded-xl border border-border">
        <table class="w-full text-left text-sm">
          <caption class="p-3 text-left font-semibold text-ink-900">Code hygiene, counted in the source</caption>
          <thead class="bg-surface-muted"><tr><th scope="col" class="p-3">Check</th><th scope="col" class="p-3">Legacy</th><th scope="col" class="p-3">Migrated</th></tr></thead>
          <tbody>
            <tr class="border-t border-border"><th scope="row" class="p-3 font-medium">Places the code writes raw HTML into the page</th><td class="p-3">{{ metrics.hygiene.htmlInjection.legacy }}</td><td class="p-3">{{ metrics.hygiene.htmlInjection.migrated }}</td></tr>
            <tr class="border-t border-border"><th scope="row" class="p-3 font-medium">Inline on*= handlers</th><td class="p-3">{{ metrics.hygiene.inlineHandlers.legacy }}</td><td class="p-3">{{ metrics.hygiene.inlineHandlers.migrated }}</td></tr>
            <tr class="border-t border-border"><th scope="row" class="p-3 font-medium">!important</th><td class="p-3">{{ metrics.hygiene.important.legacy }}</td><td class="p-3">{{ metrics.hygiene.important.migrated }}</td></tr>
            <tr class="border-t border-border"><th scope="row" class="p-3 font-medium">Globals on window</th><td class="p-3">{{ metrics.hygiene.windowGlobals.legacy }}</td><td class="p-3">{{ metrics.hygiene.windowGlobals.migrated }}</td></tr>
            <tr class="border-t border-border"><th scope="row" class="p-3 font-medium">Duplicated lines (jscpd)</th><td class="p-3">{{ metrics.duplication.legacy.percentage }}%</td><td class="p-3">{{ metrics.duplication.migrated.percentage }}%</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <!-- 5. plan -->
    <section id="plan" aria-labelledby="h-plan" class="flex flex-col gap-4">
      <h2 id="h-plan" class="text-2xl font-bold text-ink-900">The first 90 days, then the login</h2>
      <ol class="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <li v-for="p in phases" :key="p.days" class="rounded-xl border border-border bg-surface p-4">
          <p class="text-sm font-semibold text-brand-700">Days {{ p.days }}</p>
          <p class="mb-2 text-lg font-semibold text-ink-900">{{ p.title }}</p>
          <ul class="list-disc pl-5 text-sm text-ink-700"><li v-for="it in p.items" :key="it">{{ it }}</li></ul>
        </li>
      </ol>
      <p class="text-sm"><a class="underline" :href="file('docs/90-day-plan.md')">Full plan</a> · <a class="underline" :href="file('docs/migration-playbook.md')">Migration playbook</a></p>
    </section>

    <!-- 6. team -->
    <section id="team" aria-labelledby="h-team" class="flex flex-col gap-4">
      <h2 id="h-team" class="text-2xl font-bold text-ink-900">How the work is shared with two mid-level developers</h2>
      <div class="overflow-x-auto rounded-xl border border-border">
        <table class="w-full text-left text-sm">
          <caption class="sr-only">Ownership</caption>
          <thead class="bg-surface-muted"><tr><th scope="col" class="p-3">Who</th><th scope="col" class="p-3">Owns</th></tr></thead>
          <tbody><tr v-for="d in delegation" :key="d.who" class="border-t border-border"><th scope="row" class="p-3 font-medium">{{ d.who }}</th><td class="p-3">{{ d.owns }}</td></tr></tbody>
        </table>
      </div>
      <p class="max-w-3xl text-ink-700">Standards live in tooling, not in reminders: lint blocks a domain file from importing Vue, CI fails when a test fails or coverage drops below its floor, and the review checklist is short enough to actually use. <a class="underline" :href="file('docs/team-delegation.md')">Pairing rotation, checklist and definition of done</a>.</p>
    </section>

    <!-- 7. hardening -->
    <section id="hardening" aria-labelledby="h-hard" class="flex flex-col gap-4">
      <h2 id="h-hard" class="text-2xl font-bold text-ink-900">Attacked round after round, every break kept as a test</h2>
      <p class="max-w-3xl text-ink-700">In {{ reviewRounds }} rounds, fresh AI reviewer agents that had not written the code tried to break it: money edge cases, hostile input, races, slow networks, keyboard-only use, a refresh mid-flow, a flag rollback. They found <strong>{{ totalFound - ownPass }} defects</strong> and my own first pass found {{ ownPass }}. Each one became a failing test first, then a fix.</p>
      <ol class="flex flex-col gap-2">
        <li v-for="r in rounds" :key="r.round" class="flex flex-wrap items-baseline gap-3 rounded-lg border border-border bg-surface p-3">
          <span class="font-semibold">{{ r.round }}</span>
          <UiBadge :tone="r.found === 0 ? 'success' : 'warning'">{{ r.found }} real {{ r.found === 1 ? 'defect' : 'defects' }}</UiBadge>
          <span class="text-ink-700">{{ r.summary }}</span>
        </li>
      </ol>
      <p class="text-sm"><a class="underline" :href="file('docs/hardening-log.md')">Hardening log: what broke, the test, the fix</a></p>
    </section>

    <section aria-labelledby="h-how" class="flex flex-col gap-3 rounded-xl border border-border bg-surface-muted p-6">
      <h2 id="h-how" class="text-xl font-bold text-ink-900">How this was built</h2>
      <p class="max-w-3xl text-ink-700">I designed the architecture, the plan and the rules, and made every decision. Claude Code wrote much of the code under rules I set: plan first, tests first, strict types, lint-enforced boundaries, CI gates, and nothing kept until I'd reviewed it. I brought the same setup in at Cactus Gaming. It is the same way I would run your migration: fast, with a human owning the quality.</p>
      <p class="text-sm"><a class="underline" :href="file('docs/ai-workflow.md')">AI workflow</a> · <a class="underline" :href="file('docs/adr/README.md')">Every decision, with the options weighed</a></p>
    </section>
  </main>

  <footer class="border-t border-border">
    <div class="mx-auto flex max-w-6xl flex-wrap gap-4 p-6 text-sm text-ink-700">
      <span>Mohamed Mahir · Senior Front-End Developer</span>
      <a class="underline" href="https://www.linkedin.com/in/mohamed-mahir-0b872b89">LinkedIn</a>
      <a class="underline" href="https://github.com/MohmdMHR">GitHub</a>
      <span class="ml-auto">Demo project. No real company, client or customer data.</span>
    </div>
  </footer>
</template>
