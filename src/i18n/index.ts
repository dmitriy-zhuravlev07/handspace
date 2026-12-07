import { create } from 'zustand'
import { en, type Messages } from './en'
import { ru } from './ru'
import { uk } from './uk'

export type Locale = 'en' | 'ru' | 'uk'

export const LOCALES: { id: Locale; label: string; name: string; ready: boolean }[] = [
  { id: 'en', label: 'EN', name: 'English', ready: true },
  { id: 'ru', label: 'RU', name: 'Русский', ready: true },
  { id: 'uk', label: 'UA', name: 'Українська', ready: true },
]

/** Every locale implements the full `Messages` shape, so the compiler catches gaps. */
const DICTIONARIES: Record<Locale, Messages> = { en, ru, uk }

const STORAGE_KEY = 'handspace.locale'

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as Locale | null
    if (saved && LOCALES.some((l) => l.id === saved && l.ready)) return saved
  } catch {
    // Storage unavailable (private mode, blocked site data): use the default.
  }
  return 'en'
}

interface LocaleState {
  locale: Locale
  setLocale: (l: Locale) => void
}

export const useLocale = create<LocaleState>((set) => ({
  locale: initialLocale(),
  setLocale: (locale) => {
    if (!LOCALES.find((l) => l.id === locale)?.ready) return
    try {
      localStorage.setItem(STORAGE_KEY, locale)
    } catch {
      // Not persisted; the choice still applies for this visit.
    }
    document.documentElement.lang = locale
    set({ locale })
  },
}))

document.documentElement.lang = useLocale.getState().locale

/** Messages for the current locale, for React components. */
export function useT(): Messages {
  return DICTIONARIES[useLocale((s) => s.locale)]
}

/** Messages for the current locale, outside React (event handlers, async code). */
export function getT(): Messages {
  return DICTIONARIES[useLocale.getState().locale]
}
