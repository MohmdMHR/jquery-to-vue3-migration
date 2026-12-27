<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    tone?: 'info' | 'success' | 'warning' | 'danger'
    title?: string
    /** Announce immediately (role=alert). Use for errors that appear after an action. */
    live?: boolean
  }>(),
  { tone: 'info', title: undefined, live: false },
)
const tones = {
  info: 'bg-info-50 text-info-800 border-info-800/30',
  success: 'bg-success-50 text-success-800 border-success-800/30',
  warning: 'bg-warning-50 text-warning-900 border-warning-900/30',
  danger: 'bg-danger-50 text-danger-800 border-danger-800/30',
} as const
const role = computed(() => (props.live ? (props.tone === 'danger' ? 'alert' : 'status') : undefined))
</script>

<template>
  <div :role="role" :class="['rounded-md border p-4', tones[tone]]">
    <p v-if="title" class="font-semibold">{{ title }}</p>
    <div :class="title ? 'mt-1' : ''"><slot /></div>
  </div>
</template>
