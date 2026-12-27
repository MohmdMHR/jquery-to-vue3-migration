<script setup lang="ts">
/**
 * Modal dialog on the native <dialog> element: showModal() makes the rest of the page inert,
 * traps focus and handles Escape. Focus returns to the element that opened it.
 */
import { nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    title: string
    description?: string
    closeLabel?: string
    /** Prevents closing by Escape or the close button (e.g. while saving). */
    persistent?: boolean
  }>(),
  { description: undefined, closeLabel: 'Close', persistent: false },
)
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ close: [] }>()

const dialog = ref<HTMLDialogElement | null>(null)
const uid = useId()
const titleId = `modal-title-${uid}`
const descId = `modal-desc-${uid}`
let opener: HTMLElement | null = null

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

async function show(): Promise<void> {
  const el = dialog.value
  if (!el) return
  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null
  if (typeof el.showModal === 'function') el.showModal()
  else el.setAttribute('open', '')
  await nextTick()
  const target = el.querySelector<HTMLElement>('[autofocus]') ?? el.querySelector<HTMLElement>(`.ui-modal-body ${FOCUSABLE}`) ?? el.querySelector<HTMLElement>(FOCUSABLE)
  target?.focus()
}

function hide(): void {
  const el = dialog.value
  if (el) {
    if (typeof el.close === 'function' && el.open) el.close()
    else el.removeAttribute('open')
  }
  opener?.focus()
  opener = null
}

function requestClose(): void {
  if (props.persistent) return
  open.value = false
  emit('close')
}

function onCancel(event: Event): void {
  event.preventDefault() // we own the state; the watcher closes the element
  requestClose()
}

/**
 * The browser can close a dialog on its own (Chrome's close watcher closes after a second
 * Escape even when cancel was prevented). Keep `open` in sync so state never lies.
 */
function onNativeClose(): void {
  if (open.value) {
    open.value = false
    emit('close')
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') {
    event.preventDefault()
    requestClose()
  }
}

watch(open, (value) => (value ? void show() : hide()), { flush: 'post' })
watch(dialog, (el) => {
  if (el && open.value) void show()
})
onBeforeUnmount(() => {
  if (open.value) opener?.focus()
})
</script>

<template>
  <dialog
    ref="dialog"
    :aria-labelledby="titleId"
    :aria-describedby="description ? descId : undefined"
    aria-modal="true"
    class="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-lg border border-border bg-surface p-0 text-ink-900 shadow-[var(--shadow-overlay)] backdrop:bg-ink-900/50"
    @cancel="onCancel"
    @close="onNativeClose"
    @keydown="onKeydown"
  >
    <div class="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
      <div>
        <h2 :id="titleId" class="text-lg font-semibold">{{ title }}</h2>
        <p v-if="description" :id="descId" class="mt-1 text-sm text-ink-600">{{ description }}</p>
      </div>
      <button
        v-if="!persistent"
        type="button"
        class="min-h-10 min-w-10 rounded-md text-ink-700 hover:bg-surface-muted"
        :aria-label="closeLabel"
        @click="requestClose"
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
    <div class="ui-modal-body px-5 py-4"><slot /></div>
    <div v-if="$slots.footer" class="flex justify-end gap-2 border-t border-border px-5 py-3">
      <slot name="footer" />
    </div>
  </dialog>
</template>
