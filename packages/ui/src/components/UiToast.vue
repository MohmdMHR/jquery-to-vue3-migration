<script setup lang="ts">
/**
 * Toast region. Mount once near the root of the app. Both live regions are always in the DOM,
 * so screen readers announce messages added later: polite for info/success, assertive for errors.
 */
import { computed, nextTick, ref } from 'vue'
import { useToast, type Toast } from '../composables/useToast'

withDefaults(defineProps<{ closeLabel?: string }>(), { closeLabel: 'Dismiss notification' })

const toast = useToast()
const polite = computed(() => toast.toasts.filter((t) => t.tone !== 'danger'))
const assertive = computed(() => toast.toasts.filter((t) => t.tone === 'danger'))

// Where focus came from before it entered a toast: dismissing must not drop focus to <body> (R14-ux-05).
const region = ref<HTMLElement | null>(null)
let returnTo: HTMLElement | null = null
function onFocusIn(e: FocusEvent, id: number) {
  toast.pause(id, 'focus')
  const from = e.relatedTarget
  if (from instanceof HTMLElement && !region.value?.contains(from)) returnTo = from
}
async function dismissByUser(id: number) {
  const hadFocus = region.value?.contains(document.activeElement) ?? false
  toast.dismiss(id)
  if (!hadFocus) return
  await nextTick()
  const next = region.value?.querySelector<HTMLElement>('button')
  if (next) next.focus()
  else if (returnTo?.isConnected) returnTo.focus()
  if (!next) returnTo = null
}

const tones: Record<Toast['tone'], string> = {
  info: 'border-info-800/30 bg-info-50 text-info-800',
  success: 'border-success-800/30 bg-success-50 text-success-800',
  warning: 'border-warning-900/30 bg-warning-50 text-warning-900',
  danger: 'border-danger-800/30 bg-danger-50 text-danger-800',
}
</script>

<template>
  <div ref="region" class="pointer-events-none fixed end-4 bottom-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
    <div
      v-for="group in [{ key: 'polite', list: polite }, { key: 'assertive', list: assertive }]" :key="group.key"
      :role="group.key === 'assertive' ? 'alert' : 'status'"
      :aria-live="group.key === 'assertive' ? 'assertive' : 'polite'"
      class="flex flex-col gap-2"
    >
      <div
        v-for="t in group.list"
        :key="t.id"
        :class="['pointer-events-auto flex items-start justify-between gap-3 rounded-md border p-3 shadow-[var(--shadow-overlay)]', tones[t.tone]]"
        @mouseenter="toast.pause(t.id)"
        @mouseleave="toast.resume(t.id)"
        @focusin="onFocusIn($event, t.id)"
        @focusout="toast.resume(t.id, 'focus')"
      >
        <p class="text-sm font-medium">{{ t.message }}</p>
        <button type="button" class="min-h-6 min-w-6 rounded-sm" :aria-label="closeLabel" @click="dismissByUser(t.id)">
          <span aria-hidden="true">✕</span>
        </button>
      </div>
    </div>
  </div>
</template>
