import { afterEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { render, screen, cleanup } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { translate } from '@/shared/i18n'
import OnboardingWizard from '@/contexts/onboarding/ui/OnboardingWizard.vue'
import { ONBOARDING_GATEWAY, type KeyValueStore } from '@/contexts/onboarding/application/ports'

const repo = resolve(__dirname, '../../..')

afterEach(() => {
  cleanup()
  history.replaceState(null, '', '/')
  try {
    sessionStorage.clear()
  } catch {
    /* ignore */
  }
})

/* ------------------------------------------------------------------ */
/* 1. contract-first mock: cut (R14-extras-01..04, 08)                  */
/* ------------------------------------------------------------------ */
// The Prism mock served the contract without the /api/v1 prefix, needed a session cookie, invented
// field names in 422s and nonsense money, and pulled in two high advisories. It was removed; step 3
// of the API workflow now builds against the typed in-memory gateways the standalone demo runs on.
describe('round 14 extras: no broken mock is promised', () => {
  it('R14-extras-01..04/08 the Prism mock is gone and the API workflow points at the in-memory gateways', () => {
    const pkg = JSON.parse(readFileSync(resolve(repo, 'package.json'), 'utf8')) as { scripts: Record<string, string>; devDependencies: Record<string, string> }
    expect(pkg.scripts['mock:api']).toBeUndefined()
    expect(pkg.devDependencies['@stoplight/prism-cli']).toBeUndefined()
    const doc = readFileSync(resolve(repo, 'docs/api-workflow.md'), 'utf8')
    expect(doc).not.toMatch(/mock:api|prism|4010/i)
    expect(doc).toContain('in-memory-quote-gateway.ts')
  })
})

/* ------------------------------------------------------------------ */
/* 2. i18n                                                             */
/* ------------------------------------------------------------------ */
function memoryStore(): KeyValueStore {
  const m = new Map<string, string>()
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) }
}
const gateway = { submit: async () => ({ reference: 'ONB-1', status: 'received' as const }) }

describe('round 14 extras: i18n', () => {
  // R14-extras-05
  it('R14-extras-05 a visitor who opened a ?lang=ar link and switched to French gets Arabic back on reload: ?lang= stays in the URL (the wizard even rewrites it on every step) and beats the saved choice', async () => {
    history.replaceState(null, '', '/onboarding?lang=ar')
    const store = memoryStore()
    const first = render(OnboardingWizard, { props: { store, syncHistory: true }, global: { provide: { [ONBOARDING_GATEWAY]: gateway } } })
    await userEvent.selectOptions(screen.getByLabelText('اللغة'), 'fr')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Ouvrir un compte professionnel')
    first.unmount()

    // reload: same URL as the address bar now shows
    render(OnboardingWizard, { props: { store, syncHistory: true }, global: { provide: { [ONBOARDING_GATEWAY]: gateway } } })
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Ouvrir un compte professionnel')
  })

  // R14-extras-06
  it('R14-extras-06 translate() looks texts up on a plain object: inherited names crash it or leak into placeholders (e.g. a server message "constructor" or "{toString}")', () => {
    expect(() => translate('fr', 'constructor')).not.toThrow()
    expect(translate('ar', 'toString')).toBe('toString')
    expect(translate('en', 'Value {constructor}')).toBe('Value {constructor}')
  })
})
