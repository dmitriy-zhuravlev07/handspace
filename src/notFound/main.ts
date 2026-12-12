import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import '@fontsource/jetbrains-mono/400.css'
import '@fontsource/jetbrains-mono/500.css'
import '../tokens.css'
import '../surfaces.css'
import './notFound.css'
import { NOT_FOUND, NOT_FOUND_LOCALES, type NotFoundLocale, type NotFoundMessages } from '../i18n/notFound'

/**
 * 404 page: says the address leads nowhere, shows which address that was, and offers the
 * way home. Plain DOM, no React; it shares the app's fonts, tokens and glass.
 */

const STORAGE_KEY = 'handspace.locale' // same key as the app, so the choice carries over

function initialLocale(): NotFoundLocale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'en' || saved === 'ru' || saved === 'uk') return saved
  } catch {
    // Storage unavailable: fall back to the browser's language.
  }
  // Someone arriving from a broken link has never picked a language: follow the browser.
  for (const lang of navigator.languages ?? [navigator.language]) {
    const code = lang.toLowerCase().slice(0, 2)
    if (code === 'ru') return 'ru'
    if (code === 'uk') return 'uk'
    if (code === 'en') return 'en'
  }
  return 'en'
}

const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!

function apply(locale: NotFoundLocale) {
  const t: NotFoundMessages = NOT_FOUND[locale]
  document.documentElement.lang = locale
  document.title = t.title
  document.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t[el.dataset.i18n as keyof NotFoundMessages] as string
  })
  document.querySelectorAll<HTMLElement>('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t[el.dataset.i18nAria as keyof NotFoundMessages] as string)
  })
  $('.nf-scenes').textContent = t.scenes.join(' · ')
  document.querySelectorAll<HTMLButtonElement>('.nf-lang button').forEach((b) => {
    b.setAttribute('aria-checked', String(b.dataset.locale === locale))
  })
}

function setLocale(locale: NotFoundLocale) {
  try {
    localStorage.setItem(STORAGE_KEY, locale)
  } catch {
    // Not persisted; it still applies here.
  }
  apply(locale)
}

// Language switch, styled like the app's pill switch.
const lang = $('.nf-lang')
for (const l of NOT_FOUND_LOCALES) {
  const b = document.createElement('button')
  b.type = 'button'
  b.role = 'radio'
  b.dataset.locale = l.id
  b.textContent = l.label
  b.title = l.name
  b.setAttribute('aria-label', l.name)
  b.addEventListener('click', () => setLocale(l.id))
  lang.append(b)
}

// Which address was asked for: the clearest way to see what went wrong (a typo, an old link).
let path = location.pathname + location.search
try {
  path = decodeURI(path)
} catch {
  // Malformed escapes: show it as typed.
}
const pathEl = $<HTMLElement>('.nf-path-value')
pathEl.textContent = path
pathEl.title = path

apply(initialLocale())
