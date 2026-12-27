import { ref, shallowRef } from 'vue'
import { ApiFailure, describeError } from '@/shared/api/http'
import { emit } from '@/shared/bridge/event-bridge'
import { profileSchema, type ProfileInput } from '../domain/profile'
import { toE164 } from '@/shared/domain/validation'
import type { Customer, PortalGateway, PortalNotification, PortalQuote } from './ports'

export function createPortal(gateway: PortalGateway) {
  const profile = shallowRef<Customer | null>(null)
  const quotes = shallowRef<PortalQuote[]>([])
  const notifications = shallowRef<PortalNotification[]>([])
  const quotesPage = ref({ current: 1, last: 1, total: 0 })
  const loadingMore = ref(false)
  const loadMoreError = ref<string | null>(null)
  const loading = ref(false)
  const loadError = ref<string | null>(null)
  const saving = ref(false)
  const saveError = ref<string | null>(null)
  const fieldErrors = ref<Record<string, string>>({})
  const sessionExpired = ref(false)

  function handle(e: unknown, target: typeof loadError) {
    if (e instanceof ApiFailure && e.error.kind === 'unauthenticated') sessionExpired.value = true
    target.value = describeError(e)
  }

  async function load() {
    loading.value = true
    loadError.value = null
    try {
      const [p, q, n] = await Promise.all([gateway.getProfile(), gateway.listMyQuotes(), gateway.listNotifications()])
      profile.value = p
      quotes.value = q.data
      quotesPage.value = { current: q.meta.current_page, last: q.meta.last_page, total: q.meta.total }
      notifications.value = n
    } catch (e) {
      handle(e, loadError)
    } finally {
      loading.value = false
    }
  }

  /** Next page of my quotes: nothing is silently cut off (R1-20). */
  async function loadMoreQuotes() {
    if (loadingMore.value || quotesPage.value.current >= quotesPage.value.last) return
    loadingMore.value = true
    loadMoreError.value = null
    try {
      const next = await gateway.listMyQuotes(quotesPage.value.current + 1)
      // offset paging shifts when a quote is created meanwhile: never show a row twice (R2-04)
      const seen = new Set(quotes.value.map((q) => q.id))
      quotes.value = [...quotes.value, ...next.data.filter((q) => !seen.has(q.id))]
      quotesPage.value = { current: next.meta.current_page, last: next.meta.last_page, total: next.meta.total }
    } catch (e) {
      // its own message: reusing loadError would offer a Retry that reloads the profile over unsaved edits
      handle(e, loadMoreError)
    } finally {
      loadingMore.value = false
    }
  }

  /** Validate with the same rules the server uses, then send. Returns true when saved. */
  async function save(input: ProfileInput): Promise<boolean> {
    if (saving.value) return false
    const parsed = profileSchema.safeParse(input)
    if (!parsed.success) {
      fieldErrors.value = Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]))
      return false
    }
    saving.value = true
    saveError.value = null
    fieldErrors.value = {}
    try {
      const updated = await gateway.updateProfile({ ...parsed.data, phone: toE164(parsed.data.phone), city: parsed.data.city || null })
      profile.value = updated
      emit('profile:updated', { name: updated.name })
      return true
    } catch (e) {
      handle(e, saveError)
      if (e instanceof ApiFailure && e.error.kind === 'validation') {
        fieldErrors.value = Object.fromEntries(Object.entries(e.error.fields).map(([k, v]) => [k, v[0] ?? 'Invalid']))
      }
      return false
    } finally {
      saving.value = false
    }
  }

  return { profile, quotes, quotesPage, loadingMore, loadMoreError, loadMoreQuotes, notifications, loading, loadError, saving, saveError, fieldErrors, sessionExpired, load, save }
}

export type Portal = ReturnType<typeof createPortal>
