<script setup lang="ts">
import { useId } from 'vue'

withDefaults(defineProps<{ label: string }>(), {})
const open = defineModel<boolean>('open', { default: false })
const contentId = `disclosure-${useId()}`
</script>

<template>
  <div class="rounded-md border border-border">
    <button
      type="button"
      class="flex min-h-10 w-full items-center justify-between gap-2 px-4 py-2 text-start font-medium text-ink-900"
      :aria-expanded="open"
      :aria-controls="contentId"
      @click="open = !open"
    >
      <span>{{ label }}</span>
      <span aria-hidden="true" :class="['transition-transform motion-reduce:transition-none', open ? 'rotate-180' : '']">▾</span>
    </button>
    <div v-show="open" :id="contentId" class="border-t border-border px-4 py-3">
      <slot />
    </div>
  </div>
</template>
