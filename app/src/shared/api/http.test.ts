import { describe, expect, it, vi } from 'vitest'
import { ApiFailure, createHttpClient, describeError } from './http'

function respond(status: number, body: unknown) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }))
}

async function failureOf(p: Promise<unknown>) {
  try {
    await p
  } catch (e) {
    if (e instanceof ApiFailure) return e.error
    throw e
  }
  throw new Error('expected failure')
}

describe('http client', () => {
  it('sends JSON with the XSRF header from the cookie', async () => {
    document.cookie = 'XSRF-TOKEN=abc%3D'
    const f = respond(200, { ok: true })
    await createHttpClient('/api/v1', f).request('/x', { method: 'POST', body: { a: 1 }, query: { q: 'é', empty: '' } })
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toContain('/api/v1/x?q=%C3%A9')
    expect(url).not.toContain('empty')
    expect((init.headers as Record<string, string>)['X-XSRF-TOKEN']).toBe('abc=')
    expect(init.body).toBe('{"a":1}')
  })

  it('maps 422 to field errors', async () => {
    const e = await failureOf(createHttpClient('', respond(422, { message: 'Invalid', errors: { phone: ['Bad phone'] } })).request('/x'))
    expect(e).toEqual({ kind: 'validation', status: 422, message: 'Invalid', fields: { phone: ['Bad phone'] } })
  })

  it.each([
    [401, 'unauthenticated'],
    [419, 'csrf'],
    [409, 'conflict'],
    [404, 'not-found'],
    [429, 'rate-limited'],
    [500, 'server'],
  ])('maps %i to %s', async (status, kind) => {
    const e = await failureOf(createHttpClient('', respond(status, {})).request('/x'))
    expect(e.kind).toBe(kind)
  })

  it('survives a non-JSON error body (e.g. an nginx HTML page)', async () => {
    const f = vi.fn(async () => new Response('<html>502</html>', { status: 502 }))
    const e = await failureOf(createHttpClient('', f).request('/x'))
    expect(e.kind).toBe('server')
    expect(describeError(new ApiFailure(e))).not.toContain('<html>')
  })

  it('times out slow requests', async () => {
    vi.useFakeTimers()
    const f = vi.fn((_u: string, init: RequestInit) => new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))))
    const p = failureOf(createHttpClient('', f as never).request('/x', { timeoutMs: 1000 }))
    await vi.advanceTimersByTimeAsync(1001)
    expect((await p).kind).toBe('timeout')
    vi.useRealTimers()
  })

  it('reports caller aborts as aborted, not as errors to show', async () => {
    const f = vi.fn((_u: string, init: RequestInit) => new Promise<Response>((_, reject) => init.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))))
    const c = new AbortController()
    const p = failureOf(createHttpClient('', f as never).request('/x', { signal: c.signal }))
    c.abort()
    expect((await p).kind).toBe('aborted')
  })

  it('reports network failures', async () => {
    const f = vi.fn(async () => {
      throw new TypeError('Failed to fetch')
    })
    expect((await failureOf(createHttpClient('', f).request('/x'))).kind).toBe('network')
  })
})
