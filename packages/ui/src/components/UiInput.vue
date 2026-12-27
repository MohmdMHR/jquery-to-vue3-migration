<script setup lang="ts">
defineOptions({ inheritAttrs: false })

withDefaults(
  defineProps<{
    type?: 'text' | 'email' | 'tel' | 'password' | 'search' | 'url' | 'number' | 'date'
    invalid?: boolean
    describedBy?: string
  }>(),
  { type: 'text', invalid: false, describedBy: undefined },
)
const model = defineModel<string>({ default: '' })
</script>

<template>
  <input
    v-bind="$attrs"
    :value="model"
    :type="type"
    :aria-invalid="invalid || undefined"
    :aria-describedby="describedBy"
    :class="[
      'min-h-10 w-full rounded-md border bg-surface px-3 text-base text-ink-900 placeholder:text-ink-600',
      'disabled:bg-surface-muted disabled:text-ink-600',
      invalid ? 'border-danger-700' : 'border-border-strong',
    ]"
    @input="model = ($event.target as HTMLInputElement).value"
  />
</template>
