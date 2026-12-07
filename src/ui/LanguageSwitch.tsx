import type { CSSProperties } from 'react'
import { LOCALES, useLocale, useT } from '../i18n'
import { Glass } from './Glass'

/**
 * Interface language toggle. Locales without a translation stay visible but are
 * marked unavailable (aria-disabled keeps them focusable so the "soon" tip is reachable).
 */
export function LanguageSwitch() {
  const t = useT()
  const locale = useLocale((s) => s.locale)
  const setLocale = useLocale((s) => s.setLocale)
  const index = Math.max(
    0,
    LOCALES.findIndex((l) => l.id === locale),
  )

  return (
    <Glass
      className="pill-switch lang rise"
      radius={26}
      bezel={14}
      refraction={30}
      frost={5}
      role="radiogroup"
      aria-label={t.language.label}
      style={{ '--d': '0.06s' } as CSSProperties}
    >
      <div className="pill-switch-options" style={{ '--i': index } as CSSProperties}>
        <span className="pill-switch-indicator" aria-hidden="true" />
        {LOCALES.map((l) => (
          <button
            key={l.id}
            type="button"
            role="radio"
            lang={l.id}
            aria-checked={l.id === locale}
            aria-disabled={!l.ready || undefined}
            aria-label={l.ready ? l.name : `${l.name} — ${t.language.soon}`}
            data-tip={l.ready ? undefined : t.language.soon}
            onClick={() => l.ready && setLocale(l.id)}
          >
            {l.label}
          </button>
        ))}
      </div>
    </Glass>
  )
}
