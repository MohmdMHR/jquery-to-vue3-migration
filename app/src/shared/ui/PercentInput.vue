<script setup lang="ts">
import { ref, watch } from 'vue'
import { UiInput } from '@demo/ui'

/**
 * Percentage field that emits basis points. It keeps what the user typed while
 * they type (R2-01: re-rendering "12,5" as "12,50" mid-typing broke the next key)
 * and only shows the normalised value when the field is not focused.
 */
const props = defineProps<{ id?: string; describedBy?: string; invalid?: boolean }>()
const bps = defineModel<number>({ required: true })
const text = ref(format(bps.value))
const focused = ref(false)

watch(bps, (v) => {
  if (!focused.value && parse(text.value) !== v) text.value = format(v)
})

/** "12,5" or "12.5" percent -> 1250 bps, by string maths (no float rounding). Empty -> 0, invalid -> NaN. */
function parse(raw: string): number {
  const m = /^\s*(\d{1,3})(?:[.,](\d{0,2}))?\s*$/.exec(raw)
  if (!m) return raw.trim() === '' ? 0 : Number.NaN
  return Number(m[1]) * 100 + Number((m[2] ?? '').padEnd(2, '0'))
}
function format(v: number): string {
  if (!Number.isInteger(v)) return ''
  return v % 100 === 0 ? String(v / 100) : (v / 100).toFixed(2).replace('.', ',').replace(/0$/, '')
}

function onInput(v: string) {
  text.value = v
  bps.value = parse(v)
}
function onBlur() {
  focused.value = false
  if (Number.isInteger(bps.value)) text.value = format(bps.value)
}
defineExpose({ parse, format })
</script>

<template>
  <UiInput
    :id="props.id"
    :model-value="text"
    inputmode="decimal"
    :described-by="props.describedBy"
    :invalid="props.invalid"
    @update:model-value="onInput"
    @focus="focused = true"
    @blur="onBlur"
  />
</template>
