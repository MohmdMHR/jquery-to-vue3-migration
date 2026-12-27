<script setup lang="ts">
withDefaults(defineProps<{ tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger' }>(), { tone: 'neutral' })
const tones = {
  neutral: 'bg-surface-muted text-ink-700 border-border',
  info: 'bg-info-50 text-info-800 border-info-800/20',
  success: 'bg-success-50 text-success-800 border-success-800/20',
  warning: 'bg-warning-50 text-warning-900 border-warning-900/20',
  danger: 'bg-danger-50 text-danger-800 border-danger-800/20',
} as const
</script>

<template>
  <span :class="['inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-semibold', tones[tone]]">
    <slot />
  </span>
</template>
