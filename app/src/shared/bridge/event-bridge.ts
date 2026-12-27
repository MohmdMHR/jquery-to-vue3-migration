/**
 * Typed event bridge between legacy jQuery code and Vue islands during the
 * strangler-fig migration. Uses DOM CustomEvents on window, so legacy code can
 * listen with `$(window).on('bridge:quote:saved', ...)` without importing anything.
 *
 * Contract: add an event here first, then use it on both sides. Payloads are
 * plain JSON (no DOM nodes, no functions) so they can be logged and tested.
 */
export interface BridgeEvents {
  /** Vue quote builder saved a quote: legacy list can refresh its row count. */
  'quote:saved': { id: number; reference: string; totalMinor: number }
  /** Legacy page changed the selected customer (e.g. from the old header search). */
  'customer:selected': { id: number; name: string }
  /** Portal profile updated: legacy header shows the new name. */
  'profile:updated': { name: string }
  /** Onboarding submitted. */
  'onboarding:submitted': { reference: string }
  /** An island failed to mount and fell back to legacy markup. */
  'island:fallback': { island: string; reason: string }
}

export type BridgeEventName = keyof BridgeEvents

const PREFIX = 'bridge:'

export function emit<K extends BridgeEventName>(name: K, detail: BridgeEvents[K], target: EventTarget = window): void {
  target.dispatchEvent(new CustomEvent(PREFIX + name, { detail }))
}

/** Subscribe; returns an unsubscribe function so islands never leak listeners. */
export function on<K extends BridgeEventName>(name: K, handler: (detail: BridgeEvents[K]) => void, target: EventTarget = window): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<BridgeEvents[K]>).detail)
  target.addEventListener(PREFIX + name, listener)
  return () => target.removeEventListener(PREFIX + name, listener)
}
