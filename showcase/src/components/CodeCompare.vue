<script setup lang="ts">
import { ref } from 'vue'
import { UiBadge, UiDisclosure } from '@demo/ui'
import type { Comparison } from '../data/snippets'
import { file } from '../data/requirements'

defineProps<{ item: Comparison }>()
const open = ref(false)
</script>

<template>
  <article class="rounded-xl border border-border bg-surface p-4 md:p-6">
    <header class="mb-3 flex flex-wrap items-center gap-2">
      <h3 class="mr-auto text-lg font-semibold text-ink-900">{{ item.title }}</h3>
      <UiBadge v-for="id in item.issues" :key="id" tone="danger">{{ id }}</UiBadge>
    </header>
    <p class="mb-4 text-ink-700">{{ item.why }}</p>
    <UiDisclosure v-model:open="open" label="Show the code side by side">
      <div class="mt-3 grid gap-4 lg:grid-cols-2">
        <figure class="min-w-0">
          <figcaption class="mb-1 flex items-center gap-2 text-sm"><UiBadge tone="danger">Before</UiBadge><a class="truncate underline" :href="file(item.legacy.file.split(' ')[0] ?? '')">{{ item.legacy.file }}</a></figcaption>
          <pre class="max-h-[28rem] overflow-auto rounded-lg bg-ink-900 p-3 text-xs leading-relaxed text-white" tabindex="0" :aria-label="`Legacy code: ${item.title}`"><code>{{ item.legacy.code }}</code></pre>
        </figure>
        <figure class="min-w-0">
          <figcaption class="mb-1 flex items-center gap-2 text-sm"><UiBadge tone="success">After</UiBadge><a class="truncate underline" :href="file(item.migrated.file.split(' ')[0] ?? '')">{{ item.migrated.file }}</a></figcaption>
          <pre class="max-h-[28rem] overflow-auto rounded-lg bg-ink-900 p-3 text-xs leading-relaxed text-white" tabindex="0" :aria-label="`Migrated code: ${item.title}`"><code>{{ item.migrated.code }}</code></pre>
        </figure>
      </div>
    </UiDisclosure>
  </article>
</template>
