<script setup lang="ts">
import { ref } from 'vue'
import { UiTabs } from '@demo/ui'
import index from '../../public/snapshots/index.json'

// Real screenshots of the running Laravel app (scripts/snapshots.mjs). Static hosting cannot run PHP;
// the full stack runs with docker-compose.
const pairs = [
  { id: 'quote', label: 'Quote builder', legacy: 'quote-legacy.png', vue: 'quote-vue.png' },
  { id: 'list', label: 'Quote list', legacy: 'list-legacy.png', vue: 'list-vue.png' },
  { id: 'portal', label: 'Customer portal', legacy: 'portal-legacy.png', vue: 'portal-vue.png' },
  { id: 'onboarding', label: 'Onboarding', legacy: 'onboarding-legacy.png', vue: 'onboarding-vue.png' },
]
const tab = ref('quote')
const caption = (file: string) => index.shots.find((s) => s.file === file)
const src = (file: string) => `./snapshots/${file}`
</script>

<template>
  <UiTabs v-model="tab" :tabs="pairs.map((p) => ({ id: p.id, label: p.label }))" label="Systems">
    <template v-for="p in pairs" :key="p.id" #[p.id]>
      <div class="grid gap-4 lg:grid-cols-2">
        <figure v-for="side in [{ k: 'legacy', f: p.legacy, t: 'Legacy jQuery + Blade' }, { k: 'vue', f: p.vue, t: 'Vue 3 island' }]" :key="side.k" class="min-w-0">
          <a :href="src(side.f)" class="block overflow-hidden rounded-lg border border-border">
            <img :src="src(side.f)" :alt="`${side.t}: ${caption(side.f)?.caption ?? ''}`" width="1280" height="860" loading="lazy" class="h-auto w-full" />
          </a>
          <figcaption class="mt-2 text-sm"><span class="font-semibold">{{ side.t }}</span> <code class="text-xs">{{ caption(side.f)?.path }}</code><br /><span class="text-ink-700">{{ caption(side.f)?.caption }}</span></figcaption>
        </figure>
      </div>
      <p v-if="p.id === 'quote'" class="mt-3 rounded-lg bg-warning-50 p-3 text-sm text-warning-900">
        Same quote in both screenshots: legacy asks <strong>60.333,53 MAD</strong>, the migrated version <strong>59.461,08 MAD</strong>. Legacy taxes the 14% product at 20% and takes the discount after VAT, so it overcharges this customer by 872,45 MAD.
      </p>
    </template>
  </UiTabs>
  <figure class="mt-4 max-w-3xl">
    <a href="./snapshots/onboarding-ar.png" class="block overflow-hidden rounded-lg border border-border">
      <img :src="'./snapshots/onboarding-ar.png'" alt="Onboarding island in Arabic: right-to-left layout with a translated validation message" width="1280" height="860" loading="lazy" class="h-auto w-full" />
    </a>
    <figcaption class="mt-2 text-sm"><span class="font-semibold">Same island in Arabic</span> <code class="text-xs">/onboarding?lang=ar</code><br /><span class="text-ink-700">Right-to-left from logical CSS; validation messages translated; also available in French.</span></figcaption>
  </figure>
  <p class="mt-3 text-sm text-ink-600">Screenshots taken {{ new Date(index.takenAt).toLocaleDateString('en-GB') }} from the running Laravel app ({{ index.viewport }}). This page is static, so the PHP side is shown as snapshots; the whole stack (nginx, PHP-FPM, MySQL) runs with <code>docker compose up</code>. The <a class="underline" href="./demo/">live demo</a> runs the same Vue code with in-memory data.</p>
</template>
