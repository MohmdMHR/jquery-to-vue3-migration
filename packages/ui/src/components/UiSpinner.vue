<script setup lang="ts">
withDefaults(
  defineProps<{
    size?: 'sm' | 'md' | 'lg'
    /** Text read by screen readers. */
    label?: string
    /** Hide from assistive tech when the parent already announces the busy state. */
    decorative?: boolean
  }>(),
  { size: 'md', label: 'Loading', decorative: false },
)
const dims = { sm: 'h-4 w-4', md: 'h-6 w-6', lg: 'h-10 w-10' } as const
</script>

<template>
  <span
    :role="decorative ? undefined : 'status'"
    :aria-hidden="decorative || undefined"
    class="inline-flex items-center"
  >
    <svg :class="['animate-spin motion-reduce:animate-none', dims[size]]" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-opacity="0.25" stroke-width="4" />
      <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" stroke-width="4" stroke-linecap="round" />
    </svg>
    <span v-if="!decorative" class="sr-only">{{ label }}</span>
  </span>
</template>
