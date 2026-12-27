import { reactive, readonly } from 'vue'

export type ToastTone = 'info' | 'success' | 'warning' | 'danger'

export interface Toast {
  id: number
  message: string
  tone: ToastTone
  /** ms before auto-dismiss; 0 = stays until closed. */
  timeout: number
}

interface Timer {
  handle: ReturnType<typeof setTimeout> | undefined
  startedAt: number
  remaining: number
  /** why the timer is held: pointer over the toast, focus inside it. Resumes only when both are gone (R1-18). */
  holds: Set<'hover' | 'focus'>
}

const state = reactive<{ toasts: Toast[] }>({ toasts: [] })
const timers = new Map<number, Timer>()
let nextId = 1

function dismiss(id: number): void {
  const t = timers.get(id)
  if (t) clearTimeout(t.handle)
  timers.delete(id)
  const index = state.toasts.findIndex((toast) => toast.id === id)
  if (index !== -1) state.toasts.splice(index, 1)
}

function start(id: number, ms: number): void {
  const holds = timers.get(id)?.holds ?? new Set()
  timers.set(id, { handle: setTimeout(() => dismiss(id), ms), startedAt: Date.now(), remaining: ms, holds })
}

function pause(id: number, reason: 'hover' | 'focus' = 'hover'): void {
  const t = timers.get(id)
  if (!t) return
  t.holds.add(reason)
  if (t.handle === undefined) return
  clearTimeout(t.handle)
  t.remaining = Math.max(0, t.remaining - (Date.now() - t.startedAt))
  t.handle = undefined
}

function resume(id: number, reason: 'hover' | 'focus' = 'hover'): void {
  const t = timers.get(id)
  if (!t) return
  t.holds.delete(reason)
  if (t.holds.size > 0 || t.handle !== undefined) return
  start(id, t.remaining)
}

/**
 * Errors stay until closed by default (WCAG 2.2.1 Timing Adjustable); other toasts leave after 5 s,
 * and the timer pauses while the pointer or focus is on the toast.
 */
function show(message: string, options: { tone?: ToastTone; timeout?: number } = {}): number {
  const tone = options.tone ?? 'info'
  const timeout = options.timeout ?? (tone === 'danger' ? 0 : 5000)
  const id = nextId++
  state.toasts.push({ id, message, tone, timeout })
  if (timeout > 0) start(id, timeout)
  return id
}

function clear(): void {
  for (const t of [...state.toasts]) dismiss(t.id)
}

export function useToast() {
  return {
    toasts: readonly(state).toasts,
    show,
    success: (message: string) => show(message, { tone: 'success' }),
    error: (message: string) => show(message, { tone: 'danger' }),
    dismiss,
    pause,
    resume,
    clear,
  }
}
