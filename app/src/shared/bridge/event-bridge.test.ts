import { describe, expect, it, vi } from 'vitest'
import { emit, on } from './event-bridge'

describe('event bridge', () => {
  it('delivers typed payloads and unsubscribes cleanly (no leaks)', () => {
    const target = new EventTarget()
    const handler = vi.fn()
    const off = on('quote:saved', handler, target)
    emit('quote:saved', { id: 1, reference: 'Q-2026-0001', totalMinor: 100 }, target)
    off()
    emit('quote:saved', { id: 2, reference: 'Q-2026-0002', totalMinor: 200 }, target)
    expect(handler).toHaveBeenCalledTimes(1)
    expect(handler).toHaveBeenCalledWith({ id: 1, reference: 'Q-2026-0001', totalMinor: 100 })
  })

  it('is readable by plain DOM listeners, which is what jQuery uses', () => {
    const seen: unknown[] = []
    window.addEventListener('bridge:profile:updated', (e) => seen.push((e as CustomEvent).detail))
    emit('profile:updated', { name: 'Salma' })
    expect(seen).toEqual([{ name: 'Salma' }])
  })
})
