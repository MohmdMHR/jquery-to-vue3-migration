import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { fr } from './fr'
import { ar } from './ar'
import { translate } from './index'
import OnboardingWizard from '@/contexts/onboarding/ui/OnboardingWizard.vue'
import { ONBOARDING_GATEWAY, type KeyValueStore } from '@/contexts/onboarding/application/ports'

const src = (p: string) => readFileSync(resolve(__dirname, '../..', p), 'utf8')

/** Every English text the onboarding island can show: t('...') literals, step labels, plan texts, validation rules, API errors. */
function shownTexts(): string[] {
  const wizard = src('contexts/onboarding/ui/OnboardingWizard.vue')
  const literals = [...wizard.matchAll(/\bt\('([^']+)'/g)].map((m) => m[1] ?? '')
  const plans = [...wizard.matchAll(/(?:starter|business|enterprise): '([^']+)'/g)].map((m) => m[1] ?? '')
  const steps = [...src('contexts/onboarding/domain/wizard.ts').matchAll(/^\s+\w+: '([^']+)',$/gm)].map((m) => m[1] ?? '')
  const rules = [src('shared/domain/validation.ts'), src('contexts/onboarding/domain/schemas.ts')].flatMap((f) => [...f.matchAll(/(?:error: |, )'([A-Z][^']+)'\)?/g)].map((m) => m[1] ?? ''))
  const apiErrors = [...src('shared/api/http.ts').matchAll(/return '([^']+)'/g)].map((m) => m[1] ?? '')
  return [...new Set([...literals, ...plans, ...steps, ...rules, ...apiErrors])].filter((t) => !['SARL', 'SA', 'SAS', 'AE'].includes(t))
}

describe('i18n', () => {
  it('has a French and an Arabic translation for every text the onboarding island can show', () => {
    const texts = shownTexts()
    expect(texts.length).toBeGreaterThan(40)
    expect(texts.filter((t) => !(t in fr)), 'missing in fr.ts').toEqual([])
    expect(texts.filter((t) => !(t in ar)), 'missing in ar.ts').toEqual([])
  })

  it('keeps placeholders and falls back to English for unknown text (e.g. a server message)', () => {
    expect(translate('fr', 'Step {n} of {total}: {label}', { n: 2, total: 4, label: 'Contact' })).toBe('Étape 2 sur 4 : Contact')
    expect(translate('ar', 'The email has already been taken.')).toBe('The email has already been taken.')
  })

  it('Arabic switches the island to right-to-left and translates validation messages', async () => {
    const store: KeyValueStore = { get: () => null, set: () => undefined, remove: () => undefined }
    history.replaceState(null, '', '/?lang=ar')
    const { container } = render(OnboardingWizard, { props: { store, syncHistory: false }, global: { provide: { [ONBOARDING_GATEWAY]: { submit: async () => ({ reference: 'ONB-1', status: 'received' as const }) } } } })
    const section = container.querySelector('section')
    expect(section?.getAttribute('dir')).toBe('rtl')
    expect(section?.getAttribute('lang')).toBe('ar')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('فتح حساب مهني')
    await userEvent.type(screen.getByLabelText(/رقم التعريف الموحد/), '123')
    await userEvent.click(screen.getByRole('button', { name: 'متابعة' }))
    expect(await screen.findByText('يتكون رقم ICE من 15 رقماً بالضبط')).toBeTruthy()
    history.replaceState(null, '', '/')
  })
})
