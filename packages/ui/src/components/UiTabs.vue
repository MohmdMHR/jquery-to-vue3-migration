<script setup lang="ts">
/** Tabs (WAI-ARIA APG, automatic activation, roving tabindex). */
import { nextTick, ref, useId } from 'vue'

import type { UiTab } from '../types'

const props = withDefaults(defineProps<{ tabs: UiTab[]; label: string }>(), {})
const active = defineModel<string>({ required: true })

const uid = useId()
// DOM ids come from the position, never the raw tab id: "Nice to have" would make 3 IDREFs (R3-02)
const position = (id: string): number => props.tabs.findIndex((t) => t.id === id)
const tabId = (id: string): string => `tab-${uid}-${position(id)}`
const panelId = (id: string): string => `panel-${uid}-${position(id)}`
const tabEls = ref<HTMLButtonElement[]>([])

function enabledIndexes(): number[] {
  return props.tabs.map((t, i) => (t.disabled ? -1 : i)).filter((i) => i !== -1)
}

async function focusTab(index: number): Promise<void> {
  const tab = props.tabs[index]
  if (!tab) return
  active.value = tab.id
  await nextTick()
  tabEls.value[index]?.focus()
}

function onKeydown(event: KeyboardEvent, index: number): void {
  const enabled = enabledIndexes()
  const pos = enabled.indexOf(index)
  let target: number | undefined
  if (event.key === 'ArrowRight') target = enabled[(pos + 1) % enabled.length]
  else if (event.key === 'ArrowLeft') target = enabled[(pos - 1 + enabled.length) % enabled.length]
  else if (event.key === 'Home') target = enabled[0]
  else if (event.key === 'End') target = enabled[enabled.length - 1]
  if (target === undefined) return
  event.preventDefault()
  void focusTab(target)
}
</script>

<template>
  <div>
    <div role="tablist" :aria-label="label" class="flex flex-wrap gap-x-1">
      <button
        v-for="(tab, i) in tabs"
        :id="tabId(tab.id)"
        :key="tab.id"
        ref="tabEls"
        type="button"
        role="tab"
        :aria-selected="active === tab.id"
        :aria-controls="panelId(tab.id)"
        :tabindex="active === tab.id ? 0 : -1"
        :disabled="tab.disabled"
        :class="[
          // each tab draws its own line, so a wrapped row still sits on one (R16-ux-02)
          'min-h-10 border-b-2 px-4 text-sm font-medium disabled:opacity-60',
          active === tab.id ? 'border-brand-700 text-brand-700' : 'border-border text-ink-700 hover:text-ink-900',
        ]"
        @click="active = tab.id"
        @keydown="onKeydown($event, i)"
      >
        {{ tab.label }}
      </button>
    </div>
    <div
      v-for="tab in tabs"
      v-show="active === tab.id"
      :id="panelId(tab.id)"
      :key="tab.id"
      role="tabpanel"
      :aria-labelledby="tabId(tab.id)"
      tabindex="0"
      class="py-4"
    >
      <slot :name="tab.id" :tab="tab" />
    </div>
  </div>
</template>
