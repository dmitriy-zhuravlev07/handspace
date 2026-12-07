import type { CSSProperties } from 'react'
import { useT } from '../i18n'
import { setQuality, useQuality, type Quality } from '../state/quality'
import { Glass } from './Glass'

const OPTIONS: Quality[] = ['high', 'low']

/** Graphics tier toggle, styled like the language switch it sits next to. */
export function GfxSwitch() {
  const t = useT()
  const quality = useQuality((s) => s.quality)
  const index = OPTIONS.indexOf(quality)

  return (
    <Glass
      className="pill-switch gfx rise"
      radius={26}
      bezel={14}
      refraction={30}
      frost={5}
      role="radiogroup"
      aria-label={t.gfx.label}
      style={{ '--d': '0.04s' } as CSSProperties}
    >
      <span className="pill-switch-label" aria-hidden="true">
        {t.gfx.title}
      </span>
      <div className="pill-switch-options" style={{ '--i': index } as CSSProperties}>
        <span className="pill-switch-indicator" aria-hidden="true" />
        {OPTIONS.map((q) => (
          <button
            key={q}
            type="button"
            role="radio"
            aria-checked={q === quality}
            aria-label={q === 'high' ? t.gfx.highName : t.gfx.lowName}
            title={q === 'high' ? t.gfx.highName : t.gfx.lowName}
            onClick={() => setQuality(q)}
          >
            {q === 'high' ? t.gfx.high : t.gfx.low}
          </button>
        ))}
      </div>
    </Glass>
  )
}
