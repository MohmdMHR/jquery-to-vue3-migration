<script setup lang="ts">
import { computed } from 'vue'
import UiSpinner from './UiSpinner.vue'

export interface UiButtonProps {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
  type?: 'button' | 'submit' | 'reset'
  /** Shows a spinner, sets aria-busy and ignores further clicks (blocks double submit). */
  loading?: boolean
  disabled?: boolean
  block?: boolean
}

const props = withDefaults(defineProps<UiButtonProps>(), {
  variant: 'primary',
  size: 'md',
  type: 'button',
  loading: false,
  disabled: false,
  block: false,
})

const emit = defineEmits<{ click: [event: MouseEvent] }>()

const variants: Record<NonNullable<UiButtonProps['variant']>, string> = {
  primary: 'bg-brand-700 text-white hover:bg-brand-800 border-transparent',
  secondary: 'bg-surface text-brand-700 border-brand-700 hover:bg-brand-50',
  danger: 'bg-danger-700 text-white hover:bg-danger-800 border-transparent',
  ghost: 'bg-transparent text-ink-900 border-transparent hover:bg-surface-muted',
}
const sizes: Record<NonNullable<UiButtonProps['size']>, string> = {
  sm: 'min-h-8 px-3 text-sm',
  md: 'min-h-10 px-4 text-base',
  lg: 'min-h-12 px-6 text-lg',
}

const classes = computed(() => [
  'inline-flex items-center justify-center gap-2 rounded-md border font-medium transition-colors',
  'disabled:cursor-not-allowed disabled:opacity-60',
  variants[props.variant],
  sizes[props.size],
  props.block ? 'w-full' : '',
])

function onClick(event: MouseEvent): void {
  // aria-disabled (not the disabled attribute) keeps the button focusable while loading,
  // so keyboard and screen-reader users do not lose their place.
  if (props.loading || props.disabled) {
    event.preventDefault()
    event.stopImmediatePropagation()
    return
  }
  emit('click', event)
}
</script>

<template>
  <button
    :type="type"
    :class="classes"
    :disabled="disabled"
    :aria-disabled="loading || undefined"
    :aria-busy="loading || undefined"
    @click="onClick"
  >
    <UiSpinner v-if="loading" size="sm" label="" decorative />
    <slot />
  </button>
</template>
