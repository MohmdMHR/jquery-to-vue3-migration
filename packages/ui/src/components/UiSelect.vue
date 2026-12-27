<script setup lang="ts" generic="T extends string | number">
defineOptions({ inheritAttrs: false })

import type { UiSelectOption } from '../types'

withDefaults(
  defineProps<{
    options: UiSelectOption<T>[]
    /** Text of an empty first option. Omit to have none. */
    placeholder?: string
    invalid?: boolean
    describedBy?: string
  }>(),
  { placeholder: undefined, invalid: false, describedBy: undefined },
)
const model = defineModel<T | null>({ default: null })
</script>

<template>
  <select
    v-bind="$attrs"
    v-model="model"
    :aria-invalid="invalid || undefined"
    :aria-describedby="describedBy"
    :class="[
      'min-h-10 w-full rounded-md border bg-surface px-3 text-base text-ink-900',
      invalid ? 'border-danger-700' : 'border-border-strong',
    ]"
  >
    <option v-if="placeholder !== undefined" :value="null" disabled>{{ placeholder }}</option>
    <option v-for="o in options" :key="String(o.value)" :value="o.value" :disabled="o.disabled">{{ o.label }}</option>
  </select>
</template>
