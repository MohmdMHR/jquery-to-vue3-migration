import { computed, ref, watch } from 'vue'
import { ApiFailure, describeError, newIdempotencyKey } from '@/shared/api/http'
import { emit } from '@/shared/bridge/event-bridge'
import { applicationSchema } from '../domain/schemas'
import { goBack, goTo, initialWizard, restoreWizard, serialiseWizard, stepIndex, STEPS, submitStep, type Draft, type StepId } from '../domain/wizard'
import type { ApplicationReceipt, KeyValueStore, OnboardingGateway } from './ports'

export const STORAGE_KEY = 'onboarding:v1'
export const KEY_STORAGE_KEY = 'onboarding:v1:idempotency'

export function browserSessionStore(): KeyValueStore {
  return {
    get: (k) => {
      try {
        return window.sessionStorage.getItem(k)
      } catch {
        return null // storage disabled (private mode, quota): wizard still works, just not refresh-safe
      }
    },
    set: (k, v) => {
      try {
        window.sessionStorage.setItem(k, v)
      } catch {
        /* see get() */
      }
    },
    remove: (k) => {
      try {
        window.sessionStorage.removeItem(k)
      } catch {
        /* see get() */
      }
    },
  }
}

/**
 * Onboarding use cases. Fixes vs legacy: typed steps instead of magic
 * strings, refresh-safe (sessionStorage), back button aware (the UI syncs
 * the step to history), server validation mirrored, idempotent submit that
 * survives a refresh mid-request.
 */
export function createOnboarding(gateway: OnboardingGateway, store: KeyValueStore, newKey: () => string = newIdempotencyKey) {
  const state = ref(restoreWizard(store.get(STORAGE_KEY)))
  const errors = ref<Record<string, string>>({})
  const submitting = ref(false)
  const submitError = ref<string | null>(null)
  const receipt = ref<ApplicationReceipt | null>(null)

  // nothing is persisted once the application is sent (R2-02: Back after the receipt rewrote it)
  watch(state, (s) => {
    if (!receipt.value) store.set(STORAGE_KEY, serialiseWizard(s))
  }, { deep: true })

  const current = computed(() => state.value.current)
  const index = computed(() => stepIndex(state.value.current))
  const isLast = computed(() => index.value === STEPS.length - 1)

  function next(values: Draft): boolean {
    if (receipt.value) return false
    const r = submitStep(state.value, values)
    if (!r.ok) {
      errors.value = r.errors
      return false
    }
    errors.value = {}
    state.value = r.state
    return true
  }

  function back() {
    if (receipt.value) return
    errors.value = {}
    state.value = goBack(state.value)
  }

  function visit(step: StepId) {
    if (receipt.value) return
    errors.value = {}
    state.value = goTo(state.value, step)
  }

  async function submit(consent: { acceptedTerms: boolean }): Promise<boolean> {
    if (submitting.value || receipt.value) return false
    const step = submitStep(state.value, consent)
    if (!step.ok) {
      errors.value = step.errors
      return false
    }
    const parsed = applicationSchema.safeParse(step.state.draft)
    if (!parsed.success) {
      // a step was skipped somehow (e.g. tampered storage): send the user back to it
      const field = String(parsed.error.issues[0]?.path[0] ?? '')
      const owner = STEPS.find((s) => isFieldOf(s, field)) ?? 'company'
      state.value = { ...state.value, current: owner, completed: state.value.completed.filter((s) => stepIndex(s) < stepIndex(owner)) }
      errors.value = { [field]: parsed.error.issues[0]?.message ?? 'Invalid' }
      return false
    }
    // Reuse the key only for the SAME payload: a retry after a lost answer (maybe after a refresh)
    // replays on the server; an edited application is a new request with a new key (R1-13).
    const payload = JSON.stringify(parsed.data)
    submitting.value = true
    submitError.value = null
    try {
      // inside the try: any failure here must reach the user as a message, not vanish (R11-01)
      const stored = readStoredKey(store.get(KEY_STORAGE_KEY))
      const key = stored && stored.payload === payload ? stored.key : newKey()
      store.set(KEY_STORAGE_KEY, JSON.stringify({ key, payload }))
      receipt.value = await gateway.submit(parsed.data, key)
      state.value = initialWizard() // drop the personal data from memory too
      store.remove(STORAGE_KEY)
      store.remove(KEY_STORAGE_KEY)
      emit('onboarding:submitted', { reference: receipt.value.reference })
      return true
    } catch (e) {
      submitError.value = describeError(e)
      if (e instanceof ApiFailure && e.error.kind === 'validation') {
        const fields = e.error.fields
        errors.value = Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, v[0] ?? 'Invalid']))
        const owner = STEPS.find((s) => Object.keys(fields).some((f) => isFieldOf(s, f)))
        if (owner) state.value = goTo(state.value, owner)
      }
      return false
    } finally {
      submitting.value = false
    }
  }

  function restart() {
    store.remove(STORAGE_KEY)
    store.remove(KEY_STORAGE_KEY)
    receipt.value = null
    errors.value = {}
    state.value = initialWizard()
  }

  return { state, current, index, isLast, errors, submitting, submitError, receipt, next, back, visit, submit, restart }
}

function readStoredKey(raw: string | null): { key: string; payload: string } | null {
  if (!raw) return null
  try {
    const v: unknown = JSON.parse(raw)
    if (typeof v === 'object' && v !== null && typeof (v as { key?: unknown }).key === 'string' && typeof (v as { payload?: unknown }).payload === 'string') {
      return v as { key: string; payload: string }
    }
  } catch {
    /* old or corrupt value: start a new key */
  }
  return null
}

const FIELDS_BY_STEP: Record<Exclude<StepId, 'review'>, string[]> = {
  company: ['companyName', 'ice', 'legalForm'],
  contact: ['contactName', 'email', 'phone'],
  plan: ['plan'],
}

function isFieldOf(step: StepId, field: string): boolean {
  return step !== 'review' && FIELDS_BY_STEP[step].includes(field)
}

export type Onboarding = ReturnType<typeof createOnboarding>
