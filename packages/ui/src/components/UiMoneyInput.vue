<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { formatMinor, parseMoneyInput } from '../lib/money-format'
import type { MoneyInputError } from '../types'

defineOptions({ inheritAttrs: false })


const props = withDefaults(
  defineProps<{
    currency?: string
    allowNegative?: boolean
    /** Upper bound in minor units (inclusive). */
    max?: number
    invalid?: boolean
    describedBy?: string
  }>(),
  { currency: 'MAD', allowNegative: false, max: undefined, invalid: false, describedBy: undefined },
)

/**
 * Value in minor units (centimes). null = empty OR invalid: after an invalid entry the model
 * becomes null (and `error` fires), so a parent can never submit a stale amount (R2-UI-02).
 */
const model = defineModel<number | null>({ default: null })
const emit = defineEmits<{ error: [code: MoneyInputError | null] }>()

const text = ref(model.value === null ? '' : formatMinor(model.value))
const localError = ref<MoneyInputError | null>(null)
const focused = ref(false)
/** true once the user typed since focusing; only then does blur commit (R2-UI-01). */
const dirty = ref(false)
const suffixId = `money-suffix-${useId()}`

watch(model, (value) => {
  // keep the user's invalid text on screen next to its error (the model is null meanwhile)
  if (value === null && localError.value !== null) return
  if (value !== null && !dirty.value) localError.value = null
  // a value set by the parent wins unless the user is in the middle of typing
  if (!focused.value || !dirty.value) text.value = value === null ? '' : formatMinor(value)
})

const describedByAll = computed(() => [props.describedBy, suffixId].filter(Boolean).join(' '))

function commit(): void {
  const result = parseMoneyInput(text.value, { allowNegative: props.allowNegative })
  if (!result.ok) {
    localError.value = result.error
    emit('error', result.error)
    model.value = null
    return
  }
  if (result.value !== null && props.max !== undefined && result.value > props.max) {
    localError.value = 'too_high'
    emit('error', 'too_high')
    model.value = null
    return
  }
  localError.value = null
  emit('error', null)
  model.value = result.value
  text.value = result.value === null ? '' : formatMinor(result.value)
  dirty.value = false // committed: a later value from the parent wins again (R4-07)
}

/**
 * Clear text and error. A parent resetting v-model to null after an invalid entry cannot be
 * seen by a watcher (null -> null), so forms call this on "Start over" (R3-06).
 */
function reset(value: number | null = null): void {
  dirty.value = false
  localError.value = null
  emit('error', null)
  text.value = value === null ? '' : formatMinor(value)
  model.value = value
}
defineExpose({ reset })

function onBlur(): void {
  focused.value = false
  if (dirty.value) commit()
  dirty.value = false
}
</script>

<template>
  <div class="relative flex items-center">
    <input
      v-bind="$attrs"
      v-model="text"
      type="text"
      inputmode="decimal"
      autocomplete="off"
      :aria-invalid="invalid || localError !== null || undefined"
      :aria-describedby="describedByAll"
      :class="[
        'min-h-10 w-full rounded-md border bg-surface py-2 pe-14 ps-3 text-end text-base tabular-nums text-ink-900',
        invalid || localError ? 'border-danger-700' : 'border-border-strong',
      ]"
      @focus="focused = true; dirty = false"
      @input="dirty = true"
      @blur="onBlur"
      @keydown.enter="commit"
    />
    <span :id="suffixId" class="pointer-events-none absolute end-3 text-sm text-ink-600">{{ currency }}</span>
  </div>
</template>
