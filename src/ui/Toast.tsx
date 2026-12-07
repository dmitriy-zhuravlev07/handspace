import { useEffect } from 'react'
import { useApp } from '../state/appStore'
import { Glass } from './Glass'

/** Speed gauge with the needle dropping: used for the frame-rate suggestion. */
const GaugeIcon = () => (
  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
    <path d="M3.5 13.5a7 7 0 1 1 13 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    <path d="M10 12.2 6.6 9.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    <circle cx="10" cy="12.2" r="1.4" fill="currentColor" />
  </svg>
)

/** Shows a message already resolved to the current language by whoever raised it. */
export function Toast({ deferActions }: { deferActions: boolean }) {
  const toast = useApp((s) => s.toast)
  const hide = useApp((s) => s.hideToast)
  const deferred = deferActions && !!toast?.actions

  useEffect(() => {
    if (!toast || deferred) return
    const timer = window.setTimeout(hide, toast.actions ? 12000 : 5200)
    return () => window.clearTimeout(timer)
  }, [toast, deferred, hide])

  if (!toast || deferred) return null

  // A toast with choices is a slim single-row pill: icon, two short lines, two small buttons.
  if (toast.actions) {
    return (
      <Glass className="toast toast-choice" radius={30} bezel={14} refraction={28} frost={8} role="alertdialog" aria-label={toast.title ?? toast.text}>
        <span className="toast-icon">
          <GaugeIcon />
        </span>
        <span className="toast-copy">
          {toast.title && <span className="toast-title">{toast.title}</span>}
          <span className="toast-sub">{toast.text}</span>
        </span>
        <span className="toast-actions">
          {toast.actions.map((a) => (
            <button
              key={a.label}
              type="button"
              className={`btn btn-sm ${a.primary ? 'btn-accent' : 'btn-ghost'}`}
              onClick={() => {
                hide()
                a.run()
              }}
            >
              {a.label}
            </button>
          ))}
        </span>
      </Glass>
    )
  }

  return (
    <Glass className="toast" radius={20} bezel={14} refraction={30} frost={8} role="status">
      <span className="dot" data-tone={toast.tone === 'warn' ? 'warn' : 'accent'} />
      <span className="toast-text">{toast.text}</span>
    </Glass>
  )
}
