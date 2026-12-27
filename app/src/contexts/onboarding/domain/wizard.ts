import { z } from 'zod'
import { companyStep, consentStep, contactStep, planStep } from './schemas'

/** Step ids are a closed union, not magic strings (legacy issue L-041). */
export const STEPS = ['company', 'contact', 'plan', 'review'] as const
export type StepId = (typeof STEPS)[number]

export const STEP_SCHEMAS = {
  company: companyStep,
  contact: contactStep,
  plan: planStep,
  review: consentStep,
} as const satisfies Record<StepId, z.ZodType>

export const STEP_LABELS: Record<StepId, string> = {
  company: 'Company',
  contact: 'Contact',
  plan: 'Plan',
  review: 'Review & submit',
}

export type Draft = Partial<Record<string, unknown>>

export interface WizardState {
  version: 1
  current: StepId
  completed: StepId[]
  draft: Draft
}

export function initialWizard(): WizardState {
  return { version: 1, current: 'company', completed: [], draft: {} }
}

export function stepIndex(step: StepId): number {
  return STEPS.indexOf(step)
}

export type StepResult = { ok: true; state: WizardState } | { ok: false; errors: Record<string, string> }

/** Validate the current step against its schema; advance only when it passes. */
export function submitStep(state: WizardState, values: Draft): StepResult {
  const schema = STEP_SCHEMAS[state.current]
  const parsed = schema.safeParse(values)
  if (!parsed.success) {
    const errors: Record<string, string> = {}
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? '_')
      errors[key] ??= issue.message
    }
    return { ok: false, errors }
  }
  const draft = { ...state.draft, ...parsed.data }
  const completed = state.completed.includes(state.current) ? state.completed : [...state.completed, state.current]
  const next = STEPS[stepIndex(state.current) + 1] ?? state.current
  return { ok: true, state: { ...state, draft, completed, current: next } }
}

export function goBack(state: WizardState): WizardState {
  const prev = STEPS[stepIndex(state.current) - 1]
  return prev ? { ...state, current: prev } : state
}

/** Jumping is allowed only to a step whose previous steps are all completed. */
export function canVisit(state: WizardState, step: StepId): boolean {
  return STEPS.slice(0, stepIndex(step)).every((s) => state.completed.includes(s))
}

export function goTo(state: WizardState, step: StepId): WizardState {
  return canVisit(state, step) ? { ...state, current: step } : state
}

export function isComplete(state: WizardState): boolean {
  return STEPS.slice(0, -1).every((s) => state.completed.includes(s))
}

const storedSchema = z.object({
  version: z.literal(1),
  current: z.enum(STEPS),
  completed: z.array(z.enum(STEPS)),
  draft: z.record(z.string(), z.unknown()),
})

/**
 * Restore a saved wizard. Anything corrupt, old or tampered falls back to a
 * fresh wizard, and a step the user never unlocked is not reachable.
 */
export function restoreWizard(raw: string | null): WizardState {
  if (!raw) return initialWizard()
  try {
    const parsed = storedSchema.safeParse(JSON.parse(raw))
    if (!parsed.success) return initialWizard()
    const s: WizardState = { ...parsed.data, completed: [...new Set(parsed.data.completed)] }
    // never persist consent: it must be given again after a reload
    delete s.draft.acceptedTerms
    return canVisit(s, s.current) ? s : { ...s, current: 'company' }
  } catch {
    return initialWizard()
  }
}

export function serialiseWizard(state: WizardState): string {
  const { acceptedTerms: _drop, ...draft } = state.draft
  return JSON.stringify({ ...state, draft })
}
