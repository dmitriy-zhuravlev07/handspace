import { useEffect, useRef } from 'react'
import { useT } from '../i18n'
import { usePointerUi } from '../input/pointer'
import { stats } from '../state/stats'

export function Telemetry() {
  const t = useT()
  const source = usePointerUi((s) => s.source)
  const phase = usePointerUi((s) => s.phase)
  const fpsRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const id = window.setInterval(() => {
      if (fpsRef.current) fpsRef.current.textContent = String(Math.round(stats.fps)).padStart(2, '0')
    }, 500)
    return () => window.clearInterval(id)
  }, [])

  return (
    <div className="telemetry" aria-hidden="true">
      <span>
        {t.telemetry.input} <b>{t.telemetry.source[source]}</b>
      </span>
      <span>
        {t.telemetry.state} <b data-hot={phase === 'grab'}>{t.telemetry.phase[phase]}</b>
      </span>
      <span>
        {t.telemetry.fps} <b ref={fpsRef}>--</b>
      </span>
    </div>
  )
}
