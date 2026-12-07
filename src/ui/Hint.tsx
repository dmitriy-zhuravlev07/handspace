import { Fragment, type CSSProperties } from 'react'
import { useT } from '../i18n'
import { useApp } from '../state/appStore'
import { Glass } from './Glass'

export function Hint() {
  const t = useT()
  const tab = useApp((s) => s.tab)
  return (
    <Glass
      className="hint rise"
      radius={24}
      bezel={14}
      refraction={28}
      frost={5}
      style={{ '--d': '0.3s' } as CSSProperties}
      aria-hidden="true"
    >
      {t.hints[tab].map((h, i) => (
        <Fragment key={h.key}>
          {i > 0 && <span className="hint-sep" />}
          <span className="hint-item">
            <kbd>{h.key}</kbd>
            {h.text}
          </span>
        </Fragment>
      ))}
    </Glass>
  )
}
