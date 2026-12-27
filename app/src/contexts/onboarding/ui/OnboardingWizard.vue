<script setup lang="ts">
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useForm, type TypedSchema } from 'vee-validate'
import { toTypedSchema } from '@/shared/lib/vee-zod'
import { UiAlert, UiButton, UiFormField, UiInput, UiSelect, UiStepper } from '@demo/ui'
import { createOnboarding, browserSessionStore } from '../application/onboarding'
import { ONBOARDING_GATEWAY, type KeyValueStore, type OnboardingGateway } from '../application/ports'
import { LEGAL_FORMS, PLANS } from '../domain/schemas'
import { LOCALES, isLocale, useI18n } from '@/shared/i18n'
import { STEP_LABELS, STEP_SCHEMAS, STEPS, type StepId } from '../domain/wizard'

// syncHistory needs an explicit default: Vue casts a missing Boolean prop to false
const props = withDefaults(defineProps<{ store?: KeyValueStore; syncHistory?: boolean }>(), { store: undefined, syncHistory: true })
// French and Arabic (right-to-left) for Moroccan customers; layout mirrors through logical CSS
const { locale, dir, setLocale, t } = useI18n()
const languageOptions = LOCALES.map((l) => ({ value: l.code, label: l.label }))
const languageModel = computed({
  get: () => locale.value,
  set: (v: string | null) => {
    if (isLocale(v)) setLocale(v)
  },
})
const gateway = inject<OnboardingGateway>(ONBOARDING_GATEWAY)
if (!gateway) throw new Error('OnboardingGateway not provided')
const flow = createOnboarding(gateway, props.store ?? browserSessionStore())
const { current, index, errors: flowErrors, submitting, submitError, receipt } = flow

// VeeValidate drives field state; the schema follows the current step. The domain re-checks on next().
interface FormValues {
  companyName?: string
  ice?: string
  legalForm?: string
  contactName?: string
  email?: string
  phone?: string
  plan?: string
  acceptedTerms?: boolean
}
// one form across all steps; each step's schema only checks its own fields
const schema = computed(() => toTypedSchema(STEP_SCHEMAS[current.value]) as unknown as TypedSchema<FormValues>)
const { defineField, handleSubmit, errors, setErrors, values, resetForm } = useForm<FormValues>({
  validationSchema: schema,
  // consent always starts unticked (never restored from storage)
  initialValues: { ...(flow.state.value.draft as FormValues), acceptedTerms: false },
})
const [companyName] = defineField('companyName')
const [ice] = defineField('ice')
const [legalForm] = defineField('legalForm')
const [contactName] = defineField('contactName')
const [email] = defineField('email')
const [phone] = defineField('phone')
const [plan] = defineField('plan')
const [acceptedTerms] = defineField('acceptedTerms')

/**
 * Errors from the flow (server 422s, step validation) are kept here until the user edits that field.
 * Handing them to VeeValidate alone lost them: the step change re-validates the field against the
 * client schema, which accepts it, and wipes the server's message (R5-01).
 */
const flowFieldErrors = ref<Record<string, string>>({})
watch(flowErrors, (e) => {
  flowFieldErrors.value = { ...e }
  setErrors(e)
})
watch(
  () => ({ ...values }),
  (now, before) => {
    for (const key of Object.keys(flowFieldErrors.value)) {
      if ((now as Record<string, unknown>)[key] !== (before as Record<string, unknown>)[key]) delete flowFieldErrors.value[key]
    }
  },
)
const fieldErrors = computed<Record<string, string | undefined>>(() => {
  const merged: Record<string, string | undefined> = { ...(errors.value as Record<string, string | undefined>), ...flowFieldErrors.value }
  // messages come from the shared English rules (and the server); shown in the chosen language
  return Object.fromEntries(Object.entries(merged).map(([k, v]) => [k, v === undefined ? undefined : t(v)]))
})

const steps = computed(() => STEPS.map((id) => ({ id, label: t(STEP_LABELS[id]) })))
const heading = ref<HTMLElement | null>(null)
const formEl = ref<HTMLFormElement | null>(null)
// unique per island: two wizards on one page must not share ids
const planErrorId = `plan-error-${useId()}`
const termsErrorId = `terms-error-${useId()}`

// focus management: move focus to the new step's heading so screen readers announce it (legacy L-042)
watch(current, async (step, prev) => {
  // a new step starts clean: no "Required" on fields the user has not touched yet (R15-ux-06);
  // server errors live in flowFieldErrors and are kept
  // after the tick: vee-validate re-validates against the new step's schema when it changes
  await nextTick()
  resetForm({ values: { ...values } }, { force: true })
  heading.value?.focus()
  if (props.syncHistory && prev !== undefined && history.state?.step !== step) history.pushState({ step }, '', withStep(step))
})

/** Keeps the page's other query parameters (e.g. campaign tags) when recording the step. */
function withStep(step: StepId): string {
  const params = new URLSearchParams(location.search)
  params.set('step', step)
  // a ?lang= link keeps showing the language on screen (R16-ux-03); a picked language wins on reload (R15-ux-04)
  if (params.has('lang')) params.set('lang', locale.value)
  return `?${params.toString()}${location.hash}`
}

function onPopState(e: PopStateEvent) {
  const step = (e.state as { step?: StepId } | null)?.step
  if (step && STEPS.includes(step)) flow.visit(step) // back/forward button moves between steps (legacy L-044)
}
onMounted(() => {
  if (props.syncHistory) {
    history.replaceState({ step: current.value }, '', withStep(current.value))
    window.addEventListener('popstate', onPopState)
  }
})
onBeforeUnmount(() => window.removeEventListener('popstate', onPopState))

/** Invalid submit: move focus to the first field in error so screen-reader users hear it (R14-ux-03). */
async function focusFirstError() {
  await nextTick()
  formEl.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}
const onNext = handleSubmit(() => {
  flow.next({ ...values })
}, focusFirstError)
const onSubmit = handleSubmit(async () => {
  await flow.submit({ acceptedTerms: acceptedTerms.value === true })
}, focusFirstError)

function restart() {
  flow.restart()
  // force: otherwise VeeValidate merges into the initial values restored from storage (R13-02)
  resetForm({ values: { acceptedTerms: false } }, { force: true })
}

const legalOptions = LEGAL_FORMS.map((v) => ({ value: v, label: v }))
const isPlan = (v: unknown): v is (typeof PLANS)[number] => typeof v === 'string' && (PLANS as readonly string[]).includes(v)
const planInfo: Record<(typeof PLANS)[number], string> = { starter: 'Starter: 1 user', business: 'Business: up to 10 users', enterprise: 'Enterprise: unlimited users' }
</script>

<template>
  <section aria-labelledby="onb-title" class="mx-auto flex max-w-2xl flex-col gap-6" :lang="locale" :dir="dir">
    <div class="flex flex-wrap items-end justify-between gap-4">
      <h1 id="onb-title" class="text-2xl font-semibold text-ink-900">{{ t('Open a business account') }}</h1>
      <UiFormField v-slot="{ id, describedBy }" :label="t('Language')">
        <UiSelect :id="id" v-model="languageModel" :options="languageOptions" :described-by="describedBy" />
      </UiFormField>
    </div>

    <template v-if="receipt">
      <UiAlert tone="success" :title="t('Application received')" live>
        {{ t('Your reference is') }} <strong dir="ltr">{{ receipt.reference }}</strong>. {{ t('We will contact you within two working days.') }}
      </UiAlert>
      <div><UiButton variant="secondary" @click="restart">{{ t('Start a new application') }}</UiButton></div>
    </template>

    <template v-else>
      <UiStepper :steps="steps" :current="index" :label="t('Application progress')" :completed-text="t('completed')" :current-text="t('current step')" />
      <h2 ref="heading" tabindex="-1" class="text-xl font-semibold text-ink-900 outline-none">{{ t('Step {n} of {total}: {label}', { n: index + 1, total: steps.length, label: t(STEP_LABELS[current]) }) }}</h2>

      <form ref="formEl" class="flex flex-col gap-4" novalidate @submit.prevent="current === 'review' ? onSubmit() : onNext()">
        <template v-if="current === 'company'">
          <UiFormField v-slot="{ id, describedBy, invalid }" :label="t('Company name')" required :required-text="t('(required)')" :error="fieldErrors.companyName">
            <UiInput :id="id" v-model="companyName" autocomplete="organization" :described-by="describedBy" :invalid="invalid" />
          </UiFormField>
          <UiFormField v-slot="{ id, describedBy, invalid }" :label="t('ICE number')" required :required-text="t('(required)')" :hint="t('15 digits, spaces allowed')" :error="fieldErrors.ice">
            <UiInput :id="id" v-model="ice" inputmode="numeric" dir="ltr" :described-by="describedBy" :invalid="invalid" />
          </UiFormField>
          <UiFormField v-slot="{ id, describedBy, invalid }" :label="t('Legal form')" required :required-text="t('(required)')" :error="fieldErrors.legalForm">
            <UiSelect :id="id" v-model="legalForm" :options="legalOptions" :placeholder="t('Choose a legal form')" :described-by="describedBy" :invalid="invalid" />
          </UiFormField>
        </template>

        <template v-else-if="current === 'contact'">
          <UiFormField v-slot="{ id, describedBy, invalid }" :label="t('Contact name')" required :required-text="t('(required)')" :error="fieldErrors.contactName">
            <UiInput :id="id" v-model="contactName" autocomplete="name" :described-by="describedBy" :invalid="invalid" />
          </UiFormField>
          <UiFormField v-slot="{ id, describedBy, invalid }" :label="t('Email')" required :required-text="t('(required)')" :error="fieldErrors.email">
            <UiInput :id="id" v-model="email" type="email" dir="ltr" autocomplete="email" :described-by="describedBy" :invalid="invalid" />
          </UiFormField>
          <UiFormField v-slot="{ id, describedBy, invalid }" :label="t('Phone')" required :required-text="t('(required)')" :hint="t('Moroccan number, e.g. 06 12 34 56 78')" :error="fieldErrors.phone">
            <UiInput :id="id" v-model="phone" type="tel" dir="ltr" autocomplete="tel" :described-by="describedBy" :invalid="invalid" />
          </UiFormField>
        </template>

        <template v-else-if="current === 'plan'">
          <fieldset :aria-describedby="fieldErrors.plan ? planErrorId : undefined">
            <legend class="mb-2 font-medium text-ink-900">{{ t('Plan') }} <span class="sr-only">{{ t('(required)') }}</span></legend>
            <div class="flex flex-col gap-2">
              <label v-for="p in PLANS" :key="p" class="flex items-center gap-3 rounded-lg border border-border p-3 has-[:checked]:border-brand-700">
                <input v-model="plan" type="radio" name="plan" :value="p" class="size-4" :aria-invalid="fieldErrors.plan ? 'true' : undefined" />
                <span>{{ t(planInfo[p]) }}</span>
              </label>
            </div>
            <p v-if="fieldErrors.plan" :id="planErrorId" class="mt-1 text-sm font-medium text-danger-700">{{ fieldErrors.plan }}</p>
          </fieldset>
        </template>

        <template v-else>
          <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-lg border border-border p-4 text-sm">
            <dt class="text-ink-600">{{ t('Company') }}</dt><dd>{{ flow.state.value.draft.companyName }} ({{ flow.state.value.draft.legalForm }})</dd>
            <dt class="text-ink-600">{{ t('ICE') }}</dt><dd><bdi dir="ltr">{{ flow.state.value.draft.ice }}</bdi></dd>
            <dt class="text-ink-600">{{ t('Contact') }}</dt><dd>{{ flow.state.value.draft.contactName }}, {{ flow.state.value.draft.email }}, {{ flow.state.value.draft.phone }}</dd>
            <dt class="text-ink-600">{{ t('Plan') }}</dt><dd>{{ isPlan(flow.state.value.draft.plan) ? t(planInfo[flow.state.value.draft.plan]) : '' }}</dd>
          </dl>
          <div>
            <label class="flex items-start gap-3">
              <input v-model="acceptedTerms" type="checkbox" class="mt-1 size-4" :aria-invalid="fieldErrors.acceptedTerms ? 'true' : undefined" :aria-describedby="fieldErrors.acceptedTerms ? termsErrorId : undefined" />
              <span>{{ t('I accept the terms of service and confirm the details above are correct.') }}</span>
            </label>
            <p v-if="fieldErrors.acceptedTerms" :id="termsErrorId" class="mt-1 text-sm font-medium text-danger-700">{{ fieldErrors.acceptedTerms }}</p>
          </div>
        </template>

        <!-- on every step: a server error can send the user back to an earlier step (R5-01) -->
        <UiAlert v-if="submitError" tone="danger" :title="t('Not sent')" live>
          {{ t(submitError) }} {{ Object.keys(flowFieldErrors).length ? t('Your answers are kept: fix the highlighted field and continue.') : t('Your answers are kept.') }}
        </UiAlert>

        <div class="flex gap-3">
          <UiButton v-if="index > 0" variant="secondary" :disabled="submitting" @click="flow.back()">{{ t('Back') }}</UiButton>
          <UiButton type="submit" :loading="submitting">{{ current === 'review' ? t('Submit application') : t('Continue') }}</UiButton>
        </div>
      </form>
    </template>
  </section>
</template>
