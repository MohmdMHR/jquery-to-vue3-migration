<script setup lang="ts">
defineProps<{ value: string | number; label: string; note?: string }>()
</script>

<template>
  <div class="rounded-xl border border-border bg-surface p-4">
    <p class="text-3xl font-semibold tabular-nums text-ink-900">{{ value }}</p>
    <p class="text-sm font-medium text-ink-700">{{ label }}</p>
    <p v-if="note" class="mt-1 text-xs text-ink-600">{{ note }}</p>
  </div>
</template>
