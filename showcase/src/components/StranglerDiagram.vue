<template>
  <figure class="rounded-xl border border-border bg-surface p-4 md:p-6">
    <ol class="grid gap-3 md:grid-cols-4" aria-label="Strangler fig migration steps">
      <li v-for="(s, i) in steps" :key="s.t" class="relative rounded-lg border border-border bg-surface-muted p-3">
        <p class="text-xs font-semibold uppercase tracking-wide text-brand-700">Step {{ i + 1 }}</p>
        <p class="font-semibold text-ink-900">{{ s.t }}</p>
        <p class="text-sm text-ink-700">{{ s.d }}</p>
      </li>
    </ol>
    <figcaption class="mt-3 text-sm text-ink-600">Same URLs throughout. Each page flips from jQuery to a Vue island behind a flag; the old page stays one command away until the flag has stayed on long enough to delete it.</figcaption>
  </figure>
</template>

<script setup lang="ts">
const steps = [
  { t: 'Pin the behaviour', d: 'Characterisation tests run the old jQuery logic and record what it does today.' },
  { t: 'Mount an island', d: 'A Vue component replaces one widget inside the existing Blade page, behind a flag.' },
  { t: 'Bridge the gap', d: 'A typed event bridge lets old jQuery and new Vue talk while both are on the page.' },
  { t: 'Cut over, then delete', d: 'Flag on for everyone, watch, then remove the legacy page and its assets.' },
]
</script>
