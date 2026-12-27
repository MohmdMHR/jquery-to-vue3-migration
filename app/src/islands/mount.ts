import { createApp, h, type App, type Component } from 'vue'
import { createPinia } from 'pinia'
import { UiToast } from '@demo/ui'
import { createHttpClient, type HttpClient } from '@/shared/api/http'
import { emit } from '@/shared/bridge/event-bridge'
import { QUOTE_GATEWAY } from '@/contexts/quoting/application/ports'
import { PORTAL_GATEWAY } from '@/contexts/customers/application/ports'
import { ONBOARDING_GATEWAY } from '@/contexts/onboarding/application/ports'
import { createHttpQuoteGateway } from '@/contexts/quoting/infrastructure/http-quote-gateway'
import { createHttpPortalGateway } from '@/contexts/customers/infrastructure/http-portal-gateway'
import { createHttpOnboardingGateway } from '@/contexts/onboarding/infrastructure/http-onboarding-gateway'
import { islands, isIslandName } from './registry'

export type Provide = (app: App) => void

/** Wire the HTTP adapters into a Vue app (islands and the standalone SPA share this). */
export function provideHttpGateways(http: HttpClient = createHttpClient()): Provide {
  return (app) => {
    app.provide(QUOTE_GATEWAY, createHttpQuoteGateway(http))
    app.provide(PORTAL_GATEWAY, createHttpPortalGateway(http))
    app.provide(ONBOARDING_GATEWAY, createHttpOnboardingGateway(http))
  }
}

let islandCounter = 0

export interface MountResult {
  name: string
  ok: boolean
  reason?: string
  app?: App
}

function fallback(el: HTMLElement, name: string, reason: string): MountResult {
  el.dataset.islandState = 'failed'
  emit('island:fallback', { island: name, reason })
  console.error(`[island] ${name} kept its legacy fallback: ${reason}`)
  return { name, ok: false, reason }
}

/**
 * Mount one island. The element's existing children are the fallback (a
 * link to the legacy page): they are replaced only after the component has
 * loaded and validated its props, so a failed chunk or bad props leave the
 * page usable.
 */
export async function mountIsland(el: HTMLElement, provide: Provide): Promise<MountResult> {
  const name = el.dataset.island ?? ''
  // set synchronously, before any await, so a second call cannot race the first (R2-07)
  if (el.dataset.islandState === 'mounted' || el.dataset.islandState === 'mounting') return { name, ok: true }
  el.dataset.islandState = 'mounting'
  if (!isIslandName(name)) return fallback(el, name, 'unknown island')

  let rawProps: unknown
  try {
    rawProps = el.dataset.props ? JSON.parse(el.dataset.props) : {}
  } catch {
    return fallback(el, name, 'data-props is not valid JSON')
  }
  const parsed = islands[name].props.safeParse(rawProps)
  if (!parsed.success) return fallback(el, name, `invalid props: ${parsed.error.issues.map((i) => i.path.join('.')).join(', ')}`)

  let component: Component
  try {
    component = (await islands[name].load()).default
  } catch (e) {
    return fallback(el, name, `chunk failed to load: ${e instanceof Error ? e.message : String(e)}`)
  }

  const app = createApp({ render: () => [h(component, parsed.data as Record<string, unknown>), h(UiToast)] })
  app.use(createPinia())
  // unique ids per island: each island is its own app and useId() would restart at v-0 (R13-03)
  app.config.idPrefix = `${name}-${++islandCounter}`
  try {
    provide(app)
  } catch (e) {
    return fallback(el, name, `providers failed: ${e instanceof Error ? e.message : String(e)}`)
  }
  // Vue routes setup/render errors to errorHandler instead of throwing from mount(), so record them (R12-01)
  let mountError: unknown = null
  let mounting = true
  app.config.errorHandler = (err) => {
    if (mounting && mountError === null) mountError = err
    console.error(`[island] ${name}`, err)
  }
  // keep the legacy fallback nodes: if the island fails they go back, so the page is never left blank
  const fallbackNodes = [...el.childNodes]
  try {
    app.mount(el)
  } catch (e) {
    mountError ??= e
  }
  mounting = false
  if (mountError !== null) {
    try {
      app.unmount()
    } catch {
      /* already broken */
    }
    el.replaceChildren(...fallbackNodes)
    return fallback(el, name, `mount failed: ${mountError instanceof Error ? mountError.message : String(mountError)}`)
  }
  el.dataset.islandState = 'mounted'
  return { name, ok: true, app }
}

export function mountAll(root: ParentNode = document, provide: Provide = provideHttpGateways()): Promise<MountResult[]> {
  return Promise.all([...root.querySelectorAll<HTMLElement>('[data-island]')].map((el) => mountIsland(el, provide)))
}
