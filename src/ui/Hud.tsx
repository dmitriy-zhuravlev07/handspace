import { useT } from '../i18n'

/** Thin instrument frame around the viewport: corner brackets and side rulers. */
export function Hud() {
  return (
    <div className="hud" aria-hidden="true">
      <span className="hud-corner" data-c="tl" />
      <span className="hud-corner" data-c="tr" />
      <span className="hud-corner" data-c="bl" />
      <span className="hud-corner" data-c="br" />
      <span className="hud-ruler" data-side="l" />
      <span className="hud-ruler" data-side="r" />
    </div>
  )
}

export function Brand() {
  const t = useT()
  return (
    <div className="brand rise">
      <svg className="brand-mark" viewBox="0 0 34 34" fill="none" aria-hidden="true">
        <circle cx="17" cy="17" r="15.5" stroke="currentColor" strokeOpacity="0.35" />
        <ellipse cx="17" cy="17" rx="15.5" ry="6" stroke="currentColor" strokeOpacity="0.7" transform="rotate(-24 17 17)" />
        <circle cx="17" cy="17" r="3" fill="currentColor" />
        <g className="orbit-dot">
          <circle cx="17" cy="1.5" r="2" fill="#fff" />
        </g>
      </svg>
      <div className="brand-text">
        <span className="brand-name">HANDSPACE</span>
        <span className="brand-sub">{t.brand.sub}</span>
      </div>
    </div>
  )
}
