import type { components } from './schema'

export type Schemas = components['schemas']

/** Every failure the UI has to handle, as a closed union instead of thrown strings. */
export type ApiError =
  | { kind: 'validation'; status: 422; message: string; fields: Record<string, string[]> }
  | { kind: 'unauthenticated'; status: 401 }
  | { kind: 'not-found'; status: 404 }
  | { kind: 'rate-limited'; status: 429 }
  | { kind: 'conflict'; status: 409; message: string }
  | { kind: 'forbidden'; status: 403 }
  | { kind: 'csrf'; status: 419 }
  | { kind: 'server'; status: number; message: string }
  | { kind: 'network'; message: string }
  | { kind: 'timeout' }
  | { kind: 'aborted' }

export class ApiFailure extends Error {
  override name = 'ApiFailure'
  constructor(public readonly error: ApiError) {
    super(error.kind)
  }
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  query?: Record<string, string | number | undefined>
  body?: unknown
  headers?: Record<string, string>
  signal?: AbortSignal
  timeoutMs?: number
}

export type Fetch = typeof fetch

const NOT_JSON = Symbol('not-json')

function readCookie(name: string): string | undefined {
  if (typeof document === 'undefined') return undefined
  const match = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`))
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined
}

export interface HttpClient {
  request<T>(path: string, options?: RequestOptions): Promise<T>
}

/**
 * Thin fetch wrapper: base URL, JSON, Laravel XSRF cookie, timeout, abort,
 * and a typed error for every failure mode. No retries on POST (idempotency
 * keys make a manual retry safe instead).
 */
export function createHttpClient(baseUrl = '/api/v1', fetchImpl: Fetch = (...a) => fetch(...a)): HttpClient {
  return {
    async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
      const { method = 'GET', query, body, headers = {}, signal, timeoutMs = 15_000 } = options
      const url = new URL(baseUrl + path, typeof window === 'undefined' ? 'http://localhost' : window.location.origin)
      for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== '') url.searchParams.set(k, String(v))

      const controller = new AbortController()
      let timedOut = false
      const timer = setTimeout(() => {
        timedOut = true
        controller.abort()
      }, timeoutMs)
      const onOuterAbort = () => controller.abort()
      signal?.addEventListener('abort', onOuterAbort, { once: true })
      if (signal?.aborted) controller.abort()

      const xsrf = readCookie('XSRF-TOKEN')
      let response: Response
      try {
        response = await fetchImpl(url.toString(), {
          method,
          credentials: 'same-origin',
          signal: controller.signal,
          headers: {
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
            ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}),
            ...headers,
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        })
      } catch (e) {
        clearTimeout(timer)
        signal?.removeEventListener('abort', onOuterAbort)
        if (timedOut) throw new ApiFailure({ kind: 'timeout' })
        if (controller.signal.aborted) throw new ApiFailure({ kind: 'aborted' })
        throw new ApiFailure({ kind: 'network', message: e instanceof Error ? e.message : 'Network error' })
      }

      // the timeout also covers reading the body: a stalled body must not hang the UI (R1-14)
      let payload: unknown
      try {
        payload = await Promise.race([
          response.json().catch(() => NOT_JSON),
          new Promise((_, reject) => {
            if (controller.signal.aborted) reject(new Error('aborted'))
            controller.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
          }),
        ])
      } catch {
        throw new ApiFailure(timedOut ? { kind: 'timeout' } : { kind: 'aborted' })
      } finally {
        clearTimeout(timer)
        signal?.removeEventListener('abort', onOuterAbort)
      }
      if (response.ok) {
        // a 200 that is not JSON (proxy page, captive portal, login page) is a failure, not data (R2-05)
        if (payload === NOT_JSON) throw new ApiFailure({ kind: 'server', status: response.status, message: 'Unexpected response' })
        return payload as T
      }
      if (payload === NOT_JSON) payload = null

      const p = (payload ?? {}) as { message?: unknown; errors?: unknown }
      const message = typeof p.message === 'string' ? p.message : response.statusText
      switch (response.status) {
        case 401:
          throw new ApiFailure({ kind: 'unauthenticated', status: 401 })
        case 419:
          throw new ApiFailure({ kind: 'csrf', status: 419 })
        case 409:
          throw new ApiFailure({ kind: 'conflict', status: 409, message })
        case 403:
          throw new ApiFailure({ kind: 'forbidden', status: 403 })
        case 404:
          throw new ApiFailure({ kind: 'not-found', status: 404 })
        case 422:
          throw new ApiFailure({ kind: 'validation', status: 422, message, fields: isFieldErrors(p.errors) ? p.errors : {} })
        case 429:
          throw new ApiFailure({ kind: 'rate-limited', status: 429 })
        default:
          throw new ApiFailure({ kind: 'server', status: response.status, message })
      }
    },
  }
}

function isFieldErrors(v: unknown): v is Record<string, string[]> {
  return typeof v === 'object' && v !== null && Object.values(v).every((x) => Array.isArray(x) && x.every((s) => typeof s === 'string'))
}

/** Human message for any ApiError. Never echoes raw server HTML. */
export function describeError(e: unknown): string {
  if (!(e instanceof ApiFailure)) return 'Something went wrong. Please try again.'
  switch (e.error.kind) {
    case 'validation':
      return 'Please check the highlighted fields.'
    case 'unauthenticated':
      return 'Your session has expired. Please sign in again.'
    case 'forbidden':
      return 'You do not have access to this. Sign in with an account that does.'
    case 'not-found':
      return 'This item no longer exists.'
    case 'conflict':
      return 'This was already submitted with different details. Reload the page and try again.'
    case 'csrf':
      return 'This page has expired. Reload it and try again.'
    case 'rate-limited':
      return 'Too many attempts. Please wait a minute and try again.'
    case 'timeout':
      return 'The server is taking too long. Your data is safe: try again.'
    case 'network':
      return 'You seem to be offline. Check your connection and try again.'
    case 'aborted':
      return 'Request cancelled.'
    case 'server':
      return 'The server had a problem. Please try again in a moment.'
  }
}

/**
 * RFC 4122 v4 UUID. `crypto.randomUUID` exists only in secure contexts (https, localhost);
 * the documented LAMP/WAMP setups serve plain http on a custom host, where it is undefined
 * and the quote builder failed to start (R11-01). `getRandomValues` works everywhere.
 */
export function newIdempotencyKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  const b = crypto.getRandomValues(new Uint8Array(16))
  b[6] = ((b[6] ?? 0) & 0x0f) | 0x40 // version 4
  b[8] = ((b[8] ?? 0) & 0x3f) | 0x80 // variant 10
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`
}
