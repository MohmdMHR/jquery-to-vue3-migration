<script setup lang="ts">
import type { UiStep } from '../types'
const props = withDefaults(
  defineProps<{
    steps: UiStep[]
    /** Index of the current step (0-based). */
    current: number
    label?: string
    /** screen-reader texts, translatable */
    completedText?: string
    currentText?: string
  }>(),
  { label: 'Progress', completedText: 'completed', currentText: 'current step' },
)
function state(i: number): 'complete' | 'current' | 'upcoming' {
  if (i < props.current) return 'complete'
  return i === props.current ? 'current' : 'upcoming'
}
</script>

<template>
  <nav :aria-label="label">
    <ol class="flex flex-wrap gap-2 sm:gap-4">
      <li
        v-for="(step, i) in steps"
        :key="step.id"
        :aria-current="state(i) === 'current' ? 'step' : undefined"
        class="flex items-center gap-2 text-sm"
      >
        <span
          :class="[
            'inline-flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold',
            state(i) === 'complete' && 'border-brand-700 bg-brand-700 text-white',
            state(i) === 'current' && 'border-brand-700 bg-brand-50 text-brand-700',
            state(i) === 'upcoming' && 'border-border-strong text-ink-600',
          ]"
          aria-hidden="true"
        >{{ state(i) === 'complete' ? '✓' : i + 1 }}</span>
        <span :class="state(i) === 'upcoming' ? 'text-ink-600' : 'font-medium text-ink-900'">
          {{ step.label }}
          <span class="sr-only">{{
            state(i) === 'complete' ? `(${completedText})` : state(i) === 'current' ? `(${currentText})` : ''
          }}</span>
        </span>
      </li>
    </ol>
  </nav>
</template>
