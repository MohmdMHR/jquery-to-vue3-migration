import { computed, ref, type Ref } from 'vue'
import { fr } from './fr'
import { ar } from './ar'

/**
 * Minimal gettext-style i18n: English text is the key, so domain messages (Zod, server) stay
 * readable in code and tests, and any untranslated text falls back to English.
 * Arabic switches the island to right-to-left; components use logical CSS (ms/me, ps/pe,
 * text-start/end), so the layout mirrors without per-language styles.
 */
export type Locale = 'en' | 'fr' | 'ar'

export const LOCALES: { code: Locale; label: string; dir: 'ltr' | 'rtl' }[] = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
]

const DICTIONARIES: Record<Exclude<Locale, 'en'>, Record<string, string>> = { fr, ar }
const STORAGE_KEY = 'locale'

export function isLocale(v: unknown): v is Locale {
  return v === 'en' || v === 'fr' || v === 'ar'
}

const PICKED_KEY = 'locale-picked'

/**
 * A language the visitor picked in this tab first (so Back + reload never brings an older one back, R15-ux-04),
 * then ?lang= (shareable: a copied link opens in the language it shows, R16-ux-03), then the last language
 * seen in this tab, then the browser language.
 */
export function initialLocale(): Locale {
  if (typeof window === 'undefined') return 'en'
  try {
    const saved = window.sessionStorage.getItem(STORAGE_KEY)
    if (window.sessionStorage.getItem(PICKED_KEY) === '1' && isLocale(saved)) return saved
  } catch {
    /* storage disabled */
  }
  const fromUrl = new URLSearchParams(window.location.search).get('lang')
  if (isLocale(fromUrl)) return fromUrl
  try {
    const saved = window.sessionStorage.getItem(STORAGE_KEY)
    if (isLocale(saved)) return saved
  } catch {
    /* storage disabled */
  }
  const nav = (window.navigator.language || 'en').slice(0, 2)
  return isLocale(nav) ? nav : 'en'
}

export function translate(locale: Locale, text: string, params: Record<string, string | number> = {}): string {
  const dict: Record<string, string> = locale === 'en' ? {} : DICTIONARIES[locale]
  // own keys only: 'constructor' or '{toString}' must not reach Object.prototype (R14-extras-06)
  const template = Object.hasOwn(dict, text) ? (dict[text] as string) : text
  return template.replace(/\{(\w+)\}/g, (whole, k: string) => (Object.hasOwn(params, k) ? String(params[k]) : whole))
}

export function useI18n(initial: Locale = initialLocale()) {
  const locale: Ref<Locale> = ref(initial)
  const dir = computed(() => LOCALES.find((l) => l.code === locale.value)?.dir ?? 'ltr')
  function setLocale(next: Locale) {
    locale.value = next
    try {
      window.sessionStorage.setItem(STORAGE_KEY, next)
      window.sessionStorage.setItem(PICKED_KEY, '1')
    } catch {
      /* storage disabled: the choice lasts for this page */
    }
    // the address shows the language on screen, so a copied link opens the same way (R14-extras-05, R16-ux-03)
    const url = new URL(window.location.href)
    if (url.searchParams.has('lang')) {
      url.searchParams.set('lang', next)
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
    }
  }
  const t = (text: string, params?: Record<string, string | number>) => translate(locale.value, text, params)
  return { locale, dir, setLocale, t }
}
