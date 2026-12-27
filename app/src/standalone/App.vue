<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import { UiToast } from '@demo/ui'
import { islands } from '@/islands/registry'

// same lazy chunks as the Blade islands: one bundle per system
const QuoteBuilder = defineAsyncComponent(islands['quote-builder'].load)
const QuoteList = defineAsyncComponent(islands['quote-list'].load)
const CustomerPortal = defineAsyncComponent(islands['customer-portal'].load)
const OnboardingWizard = defineAsyncComponent(islands.onboarding.load)

const routes: Record<string, { label: string; component: Component; props?: Record<string, unknown> }> = {
  '#/quotes/new': { label: 'New quote', component: QuoteBuilder },
  '#/quotes': { label: 'Quotes', component: QuoteList },
  '#/portal': { label: 'Customer portal', component: CustomerPortal },
  '#/onboarding': { label: 'Onboarding', component: OnboardingWizard, props: { syncHistory: false } },
}
const hash = ref(location.hash in routes ? location.hash : '#/quotes/new')
const route = computed(() => routes[hash.value] ?? routes['#/quotes/new']!)
// only route-like hashes (#/...) change the page; "#main" from the skip link must not (R4-01)
const onHash = () => {
  if (location.hash in routes) hash.value = location.hash
  else if (location.hash.startsWith('#/')) hash.value = '#/quotes/new'
}
// a route change names the page and moves focus to it, like a page load would (R14-ux-09)
const main = ref<HTMLElement | null>(null)
const setTitle = () => (document.title = `${route.value.label} · Demo business systems (Vue 3)`)
watch(hash, async () => {
  setTitle()
  await nextTick()
  main.value?.focus()
})
onMounted(setTitle)
onMounted(() => window.addEventListener('hashchange', onHash))
onBeforeUnmount(() => window.removeEventListener('hashchange', onHash))
</script>

<template>
  <a href="#main" class="sr-only focus:not-sr-only focus:absolute focus:start-2 focus:top-2 focus:rounded focus:bg-surface focus:p-2">Skip to content</a>
  <header class="border-b border-border bg-surface">
    <nav aria-label="Systems" class="mx-auto flex max-w-5xl flex-wrap gap-1 p-3">
      <a v-for="(r, h) in routes" :key="h" :href="h" class="rounded px-3 py-2 text-sm font-medium text-ink-700 hover:bg-surface-muted" :aria-current="h === hash ? 'page' : undefined" :class="h === hash && 'bg-brand-50 text-brand-700'">{{ r.label }}</a>
    </nav>
  </header>
  <main id="main" ref="main" tabindex="-1" class="p-4 outline-none md:p-8">
    <component :is="route.component" :key="hash" v-bind="route.props ?? {}" />
  </main>
  <UiToast />
</template>
