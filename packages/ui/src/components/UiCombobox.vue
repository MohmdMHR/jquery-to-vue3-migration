<script setup lang="ts" generic="T extends string | number">
/**
 * Editable combobox with a listbox popup (WAI-ARIA APG "combobox" pattern).
 * The component only reports what was typed (debounced `search`). Fetching, cancelling
 * stale requests and passing the fresh `options` back is the caller's job.
 */
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'

import type { UiComboboxOption } from '../types'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
  defineProps<{
    options: UiComboboxOption<T>[]
    loading?: boolean
    /** Debounce for the `search` event, in ms. */
    debounce?: number
    minChars?: number
    emptyText?: string
    placeholder?: string
    invalid?: boolean
    describedBy?: string
    /** Label shown for the current value when it is not in `options` (e.g. first render). */
    selectedLabel?: string
  }>(),
  {
    loading: false,
    debounce: 250,
    minChars: 1,
    emptyText: 'No results',
    placeholder: undefined,
    invalid: false,
    describedBy: undefined,
    selectedLabel: undefined,
  },
)

const model = defineModel<T | null>({ default: null })
const emit = defineEmits<{ search: [query: string]; select: [option: UiComboboxOption<T>] }>()

const uid = useId()
const listboxId = `combobox-list-${uid}`
const optionId = (i: number): string => `combobox-opt-${uid}-${i}`

const query = ref(props.selectedLabel ?? '')
const open = ref(false)
const activeIndex = ref(-1)
let timer: ReturnType<typeof setTimeout> | undefined

// no active option while loading: the options are hidden, so nothing may be referenced or picked (R1-16)
const activeDescendant = computed(() => (open.value && !props.loading && activeIndex.value >= 0 ? optionId(activeIndex.value) : undefined))
const status = computed(() => {
  if (!open.value) return ''
  if (props.loading) return 'Loading results'
  return props.options.length === 0 ? props.emptyText : `${props.options.length} results available`
})

// new results = new list: drop the highlight instead of silently moving it to another option (R1-17)
watch(
  () => props.options,
  () => {
    activeIndex.value = -1
  },
)
watch(
  () => props.loading,
  (loading) => {
    if (loading) activeIndex.value = -1
  },
)
// the parent cleared the value (e.g. "Start over"): clear the text too, unless the user is typing (R7-07)
watch(model, (value) => {
  if (value === null && !open.value) query.value = ''
})
watch(
  () => props.selectedLabel,
  (label) => {
    if (label !== undefined && !open.value) query.value = label
  },
)

function scheduleSearch(value: string): void {
  clearTimeout(timer)
  if (value.trim().length < props.minChars) return
  timer = setTimeout(() => emit('search', value.trim()), props.debounce)
}

function onInput(event: Event): void {
  const value = (event.target as HTMLInputElement).value
  query.value = value
  open.value = true
  activeIndex.value = -1
  if (model.value !== null) model.value = null
  scheduleSearch(value)
}

function choose(index: number): void {
  const option = props.options[index]
  if (!option) return
  model.value = option.value
  query.value = option.label
  open.value = false
  activeIndex.value = -1
  emit('select', option)
}

function move(to: number): void {
  const count = props.options.length
  if (count === 0 || props.loading) return
  activeIndex.value = (to + count) % count
  document.getElementById(optionId(activeIndex.value))?.scrollIntoView?.({ block: 'nearest' })
}

function onKeydown(event: KeyboardEvent): void {
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      if (!open.value) {
        open.value = true
        if (props.options.length) move(0)
      } else move(activeIndex.value + 1)
      break
    case 'ArrowUp':
      event.preventDefault()
      if (!open.value) {
        open.value = true
        if (props.options.length) move(props.options.length - 1)
      } else move(activeIndex.value - 1)
      break
    case 'Home':
      if (open.value && activeIndex.value >= 0) {
        event.preventDefault()
        move(0)
      }
      break
    case 'End':
      if (open.value && activeIndex.value >= 0) {
        event.preventDefault()
        move(props.options.length - 1)
      }
      break
    case 'Enter':
      if (open.value && !props.loading && activeIndex.value >= 0) {
        event.preventDefault()
        choose(activeIndex.value)
      }
      break
    case 'Escape':
      if (open.value) {
        event.preventDefault()
        open.value = false
        activeIndex.value = -1
      } else if (query.value) {
        event.preventDefault()
        query.value = ''
        model.value = null
      }
      break
    case 'Tab':
      open.value = false
      break
  }
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="relative">
    <input
      v-bind="$attrs"
      :value="query"
      type="text"
      role="combobox"
      autocomplete="off"
      aria-autocomplete="list"
      :aria-expanded="open"
      :aria-controls="listboxId"
      :aria-activedescendant="activeDescendant"
      :aria-invalid="invalid || undefined"
      :aria-describedby="describedBy"
      :aria-busy="loading || undefined"
      :placeholder="placeholder"
      :class="[
        'min-h-10 w-full rounded-md border bg-surface px-3 text-base text-ink-900',
        invalid ? 'border-danger-700' : 'border-border-strong',
      ]"
      @input="onInput"
      @keydown="onKeydown"
      @blur="open = false"
    />
    <ul
      v-show="open"
      :id="listboxId"
      role="listbox"
      class="absolute z-20 mt-1 max-h-64 w-full overflow-auto rounded-md border border-border bg-surface py-1 shadow-[var(--shadow-overlay)]"
    >
      <li v-if="loading" class="px-3 py-2 text-sm text-ink-600" role="presentation">Loading…</li>
      <li v-else-if="options.length === 0" class="px-3 py-2 text-sm text-ink-600" role="presentation">{{ emptyText }}</li>
      <template v-else>
        <li
          v-for="(option, i) in options"
          :id="optionId(i)"
          :key="String(option.value)"
          role="option"
          :aria-selected="i === activeIndex"
          :class="['cursor-pointer px-3 py-2', i === activeIndex ? 'bg-brand-100 text-ink-900' : 'text-ink-900']"
          @mousedown.prevent="choose(i)"
          @mousemove="activeIndex = i"
        >
          <span class="block">{{ option.label }}</span>
          <span v-if="option.description" class="block text-sm text-ink-600">{{ option.description }}</span>
        </li>
      </template>
    </ul>
    <span class="sr-only" role="status" aria-live="polite">{{ status }}</span>
  </div>
</template>
