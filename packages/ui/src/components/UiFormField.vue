<script setup lang="ts">
import { computed, useId } from 'vue'

const props = withDefaults(
  defineProps<{
    label: string
    hint?: string
    /** Error message. When set the control is marked aria-invalid and the message is linked. */
    error?: string | null
    required?: boolean
    /** Optional fixed id for the control; generated otherwise. */
    id?: string
    /** Screen-reader text after the label of a required field (translate it). */
    requiredText?: string
  }>(),
  { hint: undefined, error: null, required: false, id: undefined, requiredText: '(required)' },
)

const generated = useId()
const controlId = computed(() => props.id ?? `field-${generated}`)
const hintId = computed(() => `${controlId.value}-hint`)
const errorId = computed(() => `${controlId.value}-error`)
const invalid = computed(() => Boolean(props.error))
const describedBy = computed(
  () => [props.hint ? hintId.value : null, invalid.value ? errorId.value : null].filter(Boolean).join(' ') || undefined,
)
</script>

<template>
  <div class="flex flex-col gap-1">
    <label :for="controlId" class="text-sm font-medium text-ink-900">
      {{ label }}
      <span v-if="required" class="text-danger-700" aria-hidden="true">*</span>
      <span v-if="required" class="sr-only">{{ requiredText }}</span>
    </label>
    <p v-if="hint" :id="hintId" class="text-sm text-ink-600">{{ hint }}</p>
    <slot :id="controlId" :described-by="describedBy" :invalid="invalid" :required="required" />
    <p v-if="invalid" :id="errorId" class="text-sm font-medium text-danger-700">{{ error }}</p>
  </div>
</template>
